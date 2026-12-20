import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull, Not, Repository } from 'typeorm';
import {
  ALLOWED_TRANSITIONS,
  MAX_ACTIVE_REQUESTS,
  MAX_TECHNICIAN_JOBS,
  RequestStatus,
  Role,
} from '../common/enums';
import { AuthUser } from '../common/http';
import { trace } from '../common/trace';
import { AssignmentEntity } from '../database/entities/assignment.entity';
import { CategoryEntity } from '../database/entities/category.entity';
import { HistoryEntity } from '../database/entities/history.entity';
import { RequestEntity } from '../database/entities/request.entity';
import { UserEntity } from '../database/entities/user.entity';
import {
  ActionNoteDto,
  AssignDto,
  CreateRequestDto,
  ListRequestsQueryDto,
  ReopenDto,
  ResolveDto,
  UpdateRequestDto,
} from './requests.dto';
import { RequestAccessPolicy } from './request-access.policy';

const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/**
 * Business rules live here. The service is stateless: nothing request-specific is kept in fields.
 * Every state-changing method runs inside a PostgreSQL transaction with pessimistic row locks
 * (always locking requests before users) so limits and status checks cannot be bypassed by
 * concurrent requests.
 */
@Injectable()
export class RequestsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(RequestEntity)
    private readonly requestsRepository: Repository<RequestEntity>,
    @InjectRepository(AssignmentEntity)
    private readonly assignmentsRepository: Repository<AssignmentEntity>,
    @InjectRepository(HistoryEntity)
    private readonly historyRepository: Repository<HistoryEntity>,
    private readonly policy: RequestAccessPolicy,
  ) {}

  // ---------- helpers ----------
  private async loadForUpdate(manager: EntityManager, id: number): Promise<RequestEntity> {
    const r = await manager
      .createQueryBuilder(RequestEntity, 'r')
      .setLock('pessimistic_write')
      .where('r.id = :id', { id })
      .getOne();
    if (!r) throw new NotFoundException('Request not found');
    return r;
  }

  private async lockUserRow(manager: EntityManager, userId: number, role?: Role): Promise<UserEntity | null> {
    const qb = manager
      .createQueryBuilder(UserEntity, 'u')
      .setLock('pessimistic_write')
      .where('u.id = :id', { id: userId });
    if (role !== undefined) {
      qb.andWhere('u.role = :role', { role });
    }
    return qb.getOne();
  }

  private async activeCount(manager: EntityManager, requesterId: number): Promise<number> {
    return manager.count(RequestEntity, {
      where: {
        requesterId,
        status: Not(In([RequestStatus.CLOSED, RequestStatus.CANCELLED])),
      },
    });
  }

  private async workload(manager: EntityManager, technicianId: number): Promise<number> {
    return manager.count(RequestEntity, {
      where: {
        assignedTechnicianId: technicianId,
        status: In([RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS]),
      },
    });
  }

  private async requireUsableCategory(manager: EntityManager, categoryId: number): Promise<CategoryEntity> {
    const c = await manager.findOne(CategoryEntity, { where: { id: categoryId } });
    if (!c) throw new NotFoundException('Category not found');
    if (!c.active) throw new ConflictException('Category is inactive and cannot receive new requests');
    return c;
  }

  /** Single enforcement point for the transition table. */
  private async transition(
    manager: EntityManager,
    r: RequestEntity,
    to: RequestStatus,
    actorId: number,
    note: string | null,
    patch: Partial<RequestEntity> = {},
  ): Promise<RequestEntity> {
    if (!ALLOWED_TRANSITIONS[r.status].includes(to)) {
      throw new ConflictException(`Invalid status transition: ${r.status} -> ${to}`);
    }
    const oldStatus = r.status;
    const now = new Date();
    Object.assign(r, patch, { status: to, updatedAt: now });
    const updated = await manager.save(RequestEntity, r);
    const historyEntry = manager.create(HistoryEntity, {
      requestId: r.id,
      oldStatus,
      newStatus: to,
      actorId,
      at: now,
      note,
    });
    await manager.save(HistoryEntity, historyEntry);
    return updated;
  }

  // ---------- create / edit / cancel ----------
  async create(actor: AuthUser, dto: CreateRequestDto): Promise<RequestEntity> {
    return this.dataSource.transaction(async (manager) => {
      await this.requireUsableCategory(manager, dto.categoryId);
      const requester = await this.lockUserRow(manager, actor.id);
      if (!requester) throw new NotFoundException('Requester not found');

      if ((await this.activeCount(manager, actor.id)) >= MAX_ACTIVE_REQUESTS) {
        throw new ConflictException(`You already have ${MAX_ACTIVE_REQUESTS} active requests`);
      }

      const now = new Date();
      const request = manager.create(RequestEntity, {
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        building: dto.building,
        room: dto.room,
        priority: dto.priority,
        status: RequestStatus.OPEN,
        requesterId: actor.id,
        assignedTechnicianId: null,
        resolvedByTechnicianId: null,
        resolutionNote: null,
        createdAt: now,
        updatedAt: now,
      });
      const created = await manager.save(RequestEntity, request);

      const historyEntry = manager.create(HistoryEntity, {
        requestId: created.id,
        oldStatus: null,
        newStatus: RequestStatus.OPEN,
        actorId: actor.id,
        at: now,
        note: 'Request created',
      });
      await manager.save(HistoryEntity, historyEntry);

      return created;
    });
  }

  async update(actor: AuthUser, id: number, dto: UpdateRequestDto): Promise<RequestEntity> {
    return this.dataSource.transaction(async (manager) => {
      if (dto.categoryId !== undefined) {
        await this.requireUsableCategory(manager, dto.categoryId);
      }
      const r = await this.loadForUpdate(manager, id);
      this.policy.assertOwner(actor, r);

      const patch: Partial<RequestEntity> = {};
      if (dto.title !== undefined) patch.title = dto.title;
      if (dto.description !== undefined) patch.description = dto.description;
      if (dto.categoryId !== undefined) patch.categoryId = dto.categoryId;
      if (dto.building !== undefined) patch.building = dto.building;
      if (dto.room !== undefined) patch.room = dto.room;
      if (dto.priority !== undefined) patch.priority = dto.priority;

      if (Object.keys(patch).length === 0) {
        throw new BadRequestException('Update body must contain at least one field');
      }
      if (r.status !== RequestStatus.OPEN) {
        throw new ConflictException('Only OPEN requests can be edited');
      }

      Object.assign(r, patch, { updatedAt: new Date() });
      return manager.save(RequestEntity, r);
    });
  }

  async cancel(actor: AuthUser, id: number, dto: ActionNoteDto): Promise<RequestEntity> {
    return this.dataSource.transaction(async (manager) => {
      const r = await this.loadForUpdate(manager, id);
      this.policy.assertOwner(actor, r);
      return this.transition(manager, r, RequestStatus.CANCELLED, actor.id, dto.note ?? 'Cancelled by requester');
    });
  }

  // ---------- dispatch ----------
  async assign(actor: AuthUser, id: number, dto: AssignDto): Promise<RequestEntity> {
    return this.dataSource.transaction(async (manager) => {
      // Lock request row FIRST, then technician row to guarantee deadlock-free concurrency.
      const r = await this.loadForUpdate(manager, id);
      const tech = await this.lockUserRow(manager, dto.technicianId, Role.TECHNICIAN);
      if (!tech) throw new NotFoundException('Technician not found');

      if (r.status !== RequestStatus.OPEN) {
        throw new ConflictException(`Only OPEN requests can be assigned (current: ${r.status})`);
      }

      const supported = await manager
        .createQueryBuilder(CategoryEntity, 'c')
        .innerJoin('c.technicians', 't', 't.id = :techId', { techId: tech.id })
        .where('c.id = :categoryId', { categoryId: r.categoryId })
        .getOne();

      if (!supported) {
        throw new ConflictException('Technician does not support this request category');
      }

      if ((await this.workload(manager, tech.id)) >= MAX_TECHNICIAN_JOBS) {
        throw new ConflictException(`Technician already has ${MAX_TECHNICIAN_JOBS} ASSIGNED/IN_PROGRESS requests`);
      }

      const now = new Date();
      const assignment = manager.create(AssignmentEntity, {
        requestId: r.id,
        technicianId: tech.id,
        assignedById: actor.id,
        assignedAt: now,
        endedAt: null,
        endReason: null,
      });
      await manager.save(AssignmentEntity, assignment);

      return this.transition(manager, r, RequestStatus.ASSIGNED, actor.id, `Assigned to technician ${tech.id}`, {
        assignedTechnicianId: tech.id,
      });
    });
  }

  // ---------- technician work ----------
  async start(actor: AuthUser, id: number, dto: ActionNoteDto): Promise<RequestEntity> {
    return this.dataSource.transaction(async (manager) => {
      const r = await this.loadForUpdate(manager, id);
      this.policy.assertAssignedTechnician(actor, r);
      return this.transition(manager, r, RequestStatus.IN_PROGRESS, actor.id, dto.note ?? null);
    });
  }

  async resolve(actor: AuthUser, id: number, dto: ResolveDto): Promise<RequestEntity> {
    return this.dataSource.transaction(async (manager) => {
      const r = await this.loadForUpdate(manager, id);
      this.policy.assertAssignedTechnician(actor, r);
      return this.transition(manager, r, RequestStatus.RESOLVED, actor.id, dto.resolutionNote, {
        resolutionNote: dto.resolutionNote,
        resolvedByTechnicianId: actor.id,
      });
    });
  }

  // ---------- requester confirmation ----------
  async close(actor: AuthUser, id: number, dto: ActionNoteDto): Promise<RequestEntity> {
    return this.dataSource.transaction(async (manager) => {
      const r = await this.loadForUpdate(manager, id);
      this.policy.assertOwner(actor, r);
      return this.transition(
        manager,
        r,
        RequestStatus.CLOSED,
        actor.id,
        dto.note ?? 'Completion confirmed by requester',
      );
    });
  }

  /**
   * RESOLVED -> OPEN. The owner's active requests (RESOLVED counts as active) must be below
   * MAX_ACTIVE_REQUESTS; close or cancel one first before reopening.
   */
  async reopen(actor: AuthUser, id: number, dto: ReopenDto): Promise<RequestEntity> {
    return this.dataSource.transaction(async (manager) => {
      // Lock request row FIRST, then requester row to avoid deadlocks.
      const r = await this.loadForUpdate(manager, id);
      this.policy.assertOwner(actor, r);
      if (r.status !== RequestStatus.RESOLVED) {
        throw new ConflictException(`Invalid status transition: ${r.status} -> OPEN`);
      }

      const requester = await this.lockUserRow(manager, actor.id);
      if (!requester) throw new NotFoundException('Requester not found');

      if ((await this.activeCount(manager, actor.id)) >= MAX_ACTIVE_REQUESTS) {
        throw new ConflictException(
          `You already have ${MAX_ACTIVE_REQUESTS} active requests; close or cancel one before reopening`,
        );
      }

      const now = new Date();
      await manager.update(
        AssignmentEntity,
        { requestId: id, endedAt: IsNull() },
        { endedAt: now, endReason: 'REOPENED' },
      );

      return this.transition(manager, r, RequestStatus.OPEN, actor.id, dto.reason, {
        assignedTechnicianId: null,
        resolvedByTechnicianId: null,
        resolutionNote: null,
      });
    });
  }

  // ---------- reads ----------
  async list(actor: AuthUser, q: ListRequestsQueryDto) {
    trace('6 service', 'RequestsService.list');

    const qb = this.requestsRepository.createQueryBuilder('r');

    // Scope FIRST (by role/ownership), then filters, then totals, then pagination.
    if (actor.role === Role.REQUESTER) {
      qb.where('r.requesterId = :userId', { userId: actor.id });
    } else if (actor.role === Role.TECHNICIAN) {
      qb.where('r.assignedTechnicianId = :userId', { userId: actor.id });
    } else if (actor.role !== Role.DISPATCHER) {
      qb.where('1 = 0');
    }

    if (q.search !== undefined) {
      qb.andWhere("LOWER(r.title) LIKE :search ESCAPE '\\'", {
        search: `%${escapeLike(q.search.toLowerCase())}%`,
      });
    }
    if (q.categoryId !== undefined) {
      qb.andWhere('r.categoryId = :categoryId', { categoryId: q.categoryId });
    }
    if (q.status !== undefined) {
      qb.andWhere('r.status = :status', { status: q.status });
    }
    if (q.priority !== undefined) {
      qb.andWhere('r.priority = :priority', { priority: q.priority });
    }

    qb.orderBy('r.createdAt', 'DESC').addOrderBy('r.id', 'DESC');
    qb.skip((q.page - 1) * q.limit).take(q.limit);

    const [items, totalItems] = await qb.getManyAndCount();
    return {
      items,
      pagination: {
        page: q.page,
        limit: q.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / q.limit),
      },
    };
  }

  async details(actor: AuthUser, id: number) {
    const r = await this.requestsRepository.findOne({ where: { id } });
    if (!r) throw new NotFoundException('Request not found');
    this.policy.assertCanView(actor, r);

    const [assignments, history] = await Promise.all([
      this.assignmentsRepository.find({
        where: { requestId: id },
        order: { id: 'ASC' },
      }),
      this.historyRepository.find({
        where: { requestId: id },
        order: { at: 'ASC', id: 'ASC' },
      }),
    ]);

    return {
      request: r,
      assignment: assignments.find((a) => a.endedAt === null) ?? null,
      assignments,
      history,
    };
  }
}
