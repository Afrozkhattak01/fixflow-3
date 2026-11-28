import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  ALLOWED_TRANSITIONS, MAX_ACTIVE_REQUESTS, MAX_TECHNICIAN_JOBS, RequestStatus, isActiveStatus, isWorkloadStatus,
} from '../common/enums';
import { AuthUser } from '../common/http';
import { trace } from '../common/trace';
import { CategoriesService } from '../categories/categories.service';
import { FIXFLOW_STORE, FixflowStore, RequestRecord } from '../storage/store.interface';
import { UsersService } from '../users/users.service';
import {
  ActionNoteDto, AssignDto, CreateRequestDto, ListRequestsQueryDto, ReopenDto, ResolveDto, UpdateRequestDto,
} from './requests.dto';
import { RequestAccessPolicy } from './request-access.policy';

const newestFirst = (a: RequestRecord, b: RequestRecord) =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id;

/**
 * Business rules live here. The service is stateless: nothing request-specific is kept in fields.
 * Every state-changing method does "load -> authorize -> check rules -> write" inside
 * store.atomic(), so limits and status checks cannot be bypassed by concurrent requests.
 */
@Injectable()
export class RequestsService {
  constructor(
    @Inject(FIXFLOW_STORE) private readonly store: FixflowStore,
    private readonly policy: RequestAccessPolicy,
    private readonly categories: CategoriesService,
    private readonly users: UsersService,
  ) {}

  // ---------- helpers ----------
  private load(id: number): RequestRecord {
    const r = this.store.getById('requests', id);
    if (!r) throw new NotFoundException('Request not found');
    return r;
  }
  private activeCount(requesterId: number): number {
    return this.store.find('requests', (r) => r.requesterId === requesterId && isActiveStatus(r.status)).length;
  }
  private workload(technicianId: number): number {
    return this.store.find('requests', (r) => r.assignedTechnicianId === technicianId && isWorkloadStatus(r.status)).length;
  }
  private requireUsableCategory(categoryId: number) {
    const c = this.categories.findById(categoryId);
    if (!c) throw new NotFoundException('Category not found');
    if (!c.active) throw new ConflictException('Category is inactive and cannot receive new requests');
    return c;
  }
  /** Single enforcement point for the transition table. */
  private transition(r: RequestRecord, to: RequestStatus, actorId: number, note: string | null, patch: Partial<RequestRecord> = {}) {
    if (!ALLOWED_TRANSITIONS[r.status].includes(to)) {
      throw new ConflictException(`Invalid status transition: ${r.status} -> ${to}`);
    }
    const now = new Date().toISOString();
    const updated = this.store.update('requests', r.id, { ...patch, status: to, updatedAt: now });
    this.store.insert('history', { requestId: r.id, oldStatus: r.status, newStatus: to, actorId, at: now, note });
    return updated;
  }

  // ---------- create / edit / cancel ----------
  create(actor: AuthUser, dto: CreateRequestDto): RequestRecord {
    return this.store.atomic(() => {
      this.requireUsableCategory(dto.categoryId);
      if (this.activeCount(actor.id) >= MAX_ACTIVE_REQUESTS) {
        throw new ConflictException(`You already have ${MAX_ACTIVE_REQUESTS} active requests`);
      }
      const now = new Date().toISOString();
      const created = this.store.insert('requests', {
        title: dto.title, description: dto.description, categoryId: dto.categoryId, building: dto.building,
        room: dto.room, priority: dto.priority, status: RequestStatus.OPEN, requesterId: actor.id,
        assignedTechnicianId: null, resolvedByTechnicianId: null, resolutionNote: null, createdAt: now, updatedAt: now,
      });
      this.store.insert('history', { requestId: created.id, oldStatus: null, newStatus: RequestStatus.OPEN, actorId: actor.id, at: now, note: 'Request created' });
      return created;
    });
  }

  update(actor: AuthUser, id: number, dto: UpdateRequestDto): RequestRecord {
    return this.store.atomic(() => {
      const r = this.load(id);
      this.policy.assertOwner(actor, r);
      const patch: Partial<RequestRecord> = {};
      for (const k of ['title', 'description', 'categoryId', 'building', 'room', 'priority'] as const) {
        if (dto[k] !== undefined) (patch as any)[k] = dto[k];
      }
      if (Object.keys(patch).length === 0) throw new BadRequestException('Update body must contain at least one field');
      if (r.status !== RequestStatus.OPEN) throw new ConflictException('Only OPEN requests can be edited');
      if (patch.categoryId !== undefined) this.requireUsableCategory(patch.categoryId);
      return this.store.update('requests', id, { ...patch, updatedAt: new Date().toISOString() });
    });
  }

  cancel(actor: AuthUser, id: number, dto: ActionNoteDto): RequestRecord {
    return this.store.atomic(() => {
      const r = this.load(id);
      this.policy.assertOwner(actor, r);
      return this.transition(r, RequestStatus.CANCELLED, actor.id, dto.note ?? 'Cancelled by requester');
    });
  }

  // ---------- dispatch ----------
  assign(actor: AuthUser, id: number, dto: AssignDto) {
    return this.store.atomic(() => {
      const r = this.load(id);
      const tech = this.users.findTechnician(dto.technicianId);
      if (!tech) throw new NotFoundException('Technician not found');
      if (r.status !== RequestStatus.OPEN) throw new ConflictException(`Only OPEN requests can be assigned (current: ${r.status})`);
      if (!tech.categoryIds.includes(r.categoryId)) throw new ConflictException('Technician does not support this request category');
      if (this.workload(tech.id) >= MAX_TECHNICIAN_JOBS) {
        throw new ConflictException(`Technician already has ${MAX_TECHNICIAN_JOBS} ASSIGNED/IN_PROGRESS requests`);
      }
      const now = new Date().toISOString();
      this.store.insert('assignments', { requestId: id, technicianId: tech.id, assignedById: actor.id, assignedAt: now, endedAt: null, endReason: null });
      return this.transition(r, RequestStatus.ASSIGNED, actor.id, `Assigned to technician ${tech.id}`, { assignedTechnicianId: tech.id });
    });
  }

  // ---------- technician work ----------
  start(actor: AuthUser, id: number, dto: ActionNoteDto): RequestRecord {
    return this.store.atomic(() => {
      const r = this.load(id);
      this.policy.assertAssignedTechnician(actor, r);
      return this.transition(r, RequestStatus.IN_PROGRESS, actor.id, dto.note ?? null);
    });
  }

  resolve(actor: AuthUser, id: number, dto: ResolveDto): RequestRecord {
    return this.store.atomic(() => {
      const r = this.load(id);
      this.policy.assertAssignedTechnician(actor, r);
      return this.transition(r, RequestStatus.RESOLVED, actor.id, dto.resolutionNote, {
        resolutionNote: dto.resolutionNote, resolvedByTechnicianId: actor.id,
      });
    });
  }

  // ---------- requester confirmation ----------
  close(actor: AuthUser, id: number, dto: ActionNoteDto): RequestRecord {
    return this.store.atomic(() => {
      const r = this.load(id);
      this.policy.assertOwner(actor, r);
      return this.transition(r, RequestStatus.CLOSED, actor.id, dto.note ?? 'Completion confirmed by requester');
    });
  }

  /**
   * RESOLVED -> OPEN. Interpretation of the active-limit rule (see README): the owner's active
   * requests (RESOLVED counts as active) must be below the limit, i.e. an owner who "already has
   * five active requests" cannot reopen; they must close/cancel one first.
   */
  reopen(actor: AuthUser, id: number, dto: ReopenDto): RequestRecord {
    return this.store.atomic(() => {
      const r = this.load(id);
      this.policy.assertOwner(actor, r);
      if (r.status !== RequestStatus.RESOLVED) throw new ConflictException(`Invalid status transition: ${r.status} -> OPEN`);
      if (this.activeCount(actor.id) >= MAX_ACTIVE_REQUESTS) {
        throw new ConflictException(`You already have ${MAX_ACTIVE_REQUESTS} active requests; close or cancel one before reopening`);
      }
      const now = new Date().toISOString();
      for (const a of this.store.find('assignments', (x) => x.requestId === id && x.endedAt === null)) {
        this.store.update('assignments', a.id, { endedAt: now, endReason: 'REOPENED' });
      }
      return this.transition(r, RequestStatus.OPEN, actor.id, dto.reason, {
        assignedTechnicianId: null, resolvedByTechnicianId: null, resolutionNote: null,
      });
    });
  }

  // ---------- reads ----------
  list(actor: AuthUser, q: ListRequestsQueryDto) {
    trace('6 service', 'RequestsService.list');
    const search = q.search?.toLowerCase();
    // Scope FIRST (by role/ownership), then filters, then totals, then pagination.
    const rows = this.store
      .find('requests', (r) => this.policy.canView(actor, r))
      .filter((r) =>
        (search === undefined || r.title.toLowerCase().includes(search)) &&
        (q.categoryId === undefined || r.categoryId === q.categoryId) &&
        (q.status === undefined || r.status === q.status) &&
        (q.priority === undefined || r.priority === q.priority))
      .sort(newestFirst);
    const totalItems = rows.length;
    const start = (q.page - 1) * q.limit;
    return {
      items: rows.slice(start, start + q.limit),
      pagination: { page: q.page, limit: q.limit, totalItems, totalPages: Math.ceil(totalItems / q.limit) },
    };
  }

  details(actor: AuthUser, id: number) {
    const r = this.load(id);
    this.policy.assertCanView(actor, r);
    const assignments = this.store.find('assignments', (a) => a.requestId === id).sort((a, b) => a.id - b.id);
    const history = this.store.find('history', (h) => h.requestId === id)
      .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id - b.id));
    return { request: r, assignment: assignments.find((a) => a.endedAt === null) ?? null, assignments, history };
  }
}
