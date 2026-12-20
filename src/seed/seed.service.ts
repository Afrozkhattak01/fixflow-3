import { Injectable, Logger } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { Priority, RequestStatus as S, Role } from '../common/enums';
import { AssignmentEntity } from '../database/entities/assignment.entity';
import { CategoryEntity } from '../database/entities/category.entity';
import { FeedbackEntity } from '../database/entities/feedback.entity';
import { HistoryEntity } from '../database/entities/history.entity';
import { RequestEntity } from '../database/entities/request.entity';
import { UserEntity } from '../database/entities/user.entity';

export const DEMO_PASSWORD = 'Demo12345';
export const DEMO_ACCOUNTS = [
  { email: 'alice@fixflow.test', role: Role.REQUESTER },
  { email: 'bob@fixflow.test', role: Role.REQUESTER },
  { email: 'tech1@fixflow.test', role: Role.TECHNICIAN, supports: 'Electrical, IT Support' },
  { email: 'tech2@fixflow.test', role: Role.TECHNICIAN, supports: 'Plumbing, Furniture' },
  { email: 'tech3@fixflow.test', role: Role.TECHNICIAN, supports: 'all four categories' },
  { email: 'dispatcher@fixflow.test', role: Role.DISPATCHER },
];

/**
 * Idempotent PostgreSQL seed service.
 * Safe to run multiple times: avoids duplicate categories, users, requests, and feedback,
 * and never wipes existing application data.
 */
@Injectable()
export class SeedService {
  private readonly logger = new Logger('Seed');

  constructor(private readonly dataSource: DataSource) {}

  async run(): Promise<void> {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    const t0 = Date.parse('2026-01-05T09:00:00.000Z');
    let tick = 0;
    const at = () => new Date(t0 + 3_600_000 * tick++);

    let categoriesCreated = 0;
    let usersCreated = 0;
    let requestsCreated = 0;
    let feedbackCreated = 0;

    await this.dataSource.transaction(async (manager) => {
      const ensureCategory = async (name: string, description: string): Promise<CategoryEntity> => {
        const existing = await manager
          .createQueryBuilder(CategoryEntity, 'c')
          .where('LOWER(c.name) = LOWER(:name)', { name })
          .getOne();
        if (existing) return existing;

        const created = manager.create(CategoryEntity, {
          name,
          description,
          active: true,
          createdAt: at(),
        });
        categoriesCreated++;
        return manager.save(CategoryEntity, created);
      };

      const [elec, plumb, it, furn] = [
        await ensureCategory('Electrical', 'Lighting, sockets, wiring and projector power faults'),
        await ensureCategory('Plumbing', 'Leaks, blocked drains, taps and washroom fixtures'),
        await ensureCategory('IT Support', 'Network, Wi-Fi, projector and computer lab problems'),
        await ensureCategory('Furniture', 'Desks, chairs, whiteboards and fixtures in rooms'),
      ];

      const ensureUser = async (
        fullName: string,
        email: string,
        role: Role,
        categories: CategoryEntity[] = [],
      ): Promise<UserEntity> => {
        const normalized = email.trim().toLowerCase();
        const existing = await manager.findOne(UserEntity, {
          where: { email: normalized },
          relations: { categories: true },
        });
        if (existing) {
          if (role === Role.TECHNICIAN && (!existing.categories || existing.categories.length === 0) && categories.length > 0) {
            existing.categories = categories;
            return manager.save(UserEntity, existing);
          }
          return existing;
        }

        const created = manager.create(UserEntity, {
          fullName,
          email: normalized,
          passwordHash: hash,
          role,
          categories,
          createdAt: at(),
        });
        usersCreated++;
        return manager.save(UserEntity, created);
      };

      const alice = await ensureUser('Alice Requester', 'alice@fixflow.test', Role.REQUESTER);
      const bob = await ensureUser('Bob Requester', 'bob@fixflow.test', Role.REQUESTER);
      const t1 = await ensureUser('Tariq Technician', 'tech1@fixflow.test', Role.TECHNICIAN, [elec, it]);
      const t2 = await ensureUser('Sana Technician', 'tech2@fixflow.test', Role.TECHNICIAN, [plumb, furn]);
      const t3 = await ensureUser('Hamza Technician', 'tech3@fixflow.test', Role.TECHNICIAN, [elec, plumb, it, furn]);
      const disp = await ensureUser('Dina Dispatcher', 'dispatcher@fixflow.test', Role.DISPATCHER);
      void t3;

      const existingRequestCount = await manager.count(RequestEntity);
      if (existingRequestCount > 0) {
        return;
      }

      const mkRequest = async (
        requesterId: number,
        title: string,
        description: string,
        categoryId: number,
        building: string,
        room: string,
        priority: Priority,
        path: S[],
        techId?: number,
      ): Promise<RequestEntity> => {
        const createdAt = at();
        let req = manager.create(RequestEntity, {
          title,
          description,
          categoryId,
          building,
          room,
          priority,
          status: S.OPEN,
          requesterId,
          assignedTechnicianId: null,
          resolvedByTechnicianId: null,
          resolutionNote: null,
          createdAt,
          updatedAt: createdAt,
        });
        req = await manager.save(RequestEntity, req);
        requestsCreated++;

        await manager.save(
          HistoryEntity,
          manager.create(HistoryEntity, {
            requestId: req.id,
            oldStatus: null,
            newStatus: S.OPEN,
            actorId: requesterId,
            at: createdAt,
            note: 'Request created',
          }),
        );

        let prev = S.OPEN;
        for (const next of path) {
          const when = at();
          let actorId = requesterId;
          let note: string | null = null;
          req.status = next;
          req.updatedAt = when;

          if (next === S.ASSIGNED) {
            actorId = disp.id;
            req.assignedTechnicianId = techId!;
            note = `Assigned to technician ${techId}`;
            await manager.save(
              AssignmentEntity,
              manager.create(AssignmentEntity, {
                requestId: req.id,
                technicianId: techId!,
                assignedById: disp.id,
                assignedAt: when,
                endedAt: null,
                endReason: null,
              }),
            );
          } else if (next === S.IN_PROGRESS) {
            actorId = techId!;
          } else if (next === S.RESOLVED) {
            actorId = techId!;
            note = 'Fault repaired and tested with the requester present.';
            req.resolutionNote = note;
            req.resolvedByTechnicianId = techId!;
          } else if (next === S.CLOSED) {
            note = 'Completion confirmed by requester';
          } else if (next === S.CANCELLED) {
            note = 'Cancelled by requester';
          }

          req = await manager.save(RequestEntity, req);
          await manager.save(
            HistoryEntity,
            manager.create(HistoryEntity, {
              requestId: req.id,
              oldStatus: prev,
              newStatus: next,
              actorId,
              at: when,
              note,
            }),
          );
          prev = next;
        }
        return req;
      };

      await mkRequest(
        alice.id,
        'Projector flickering in Hall B',
        'The ceiling projector in Lecture Hall B flickers and shuts off during lectures.',
        elec.id,
        'Science Block',
        'B-101',
        Priority.HIGH,
        [],
      );
      await mkRequest(
        alice.id,
        'Leaking pipe in washroom',
        'Water is dripping from the pipe under the washroom basin on the second floor.',
        plumb.id,
        'Library',
        'WR-2',
        Priority.MEDIUM,
        [S.ASSIGNED],
        t2.id,
      );
      await mkRequest(
        alice.id,
        'Wi-Fi dropping in Computer Lab 4',
        'Wi-Fi disconnects every few minutes for all machines in Computer Lab 4.',
        it.id,
        'Engineering Block',
        'Lab 4',
        Priority.MEDIUM,
        [S.ASSIGNED, S.IN_PROGRESS, S.RESOLVED],
        t1.id,
      );
      const closed = await mkRequest(
        alice.id,
        'Broken chairs in seminar room',
        'Three chairs in the seminar room have broken legs and are unsafe to use.',
        furn.id,
        'Admin Block',
        'S-12',
        Priority.LOW,
        [S.ASSIGNED, S.IN_PROGRESS, S.RESOLVED, S.CLOSED],
        t2.id,
      );
      await manager.save(
        FeedbackEntity,
        manager.create(FeedbackEntity, {
          requestId: closed.id,
          requesterId: alice.id,
          technicianId: t2.id,
          rating: 4,
          comment: 'Fixed quickly.',
          createdAt: at(),
        }),
      );
      feedbackCreated++;

      await mkRequest(
        bob.id,
        'Desk wobbles in Room 7',
        'The front desk in Room 7 wobbles badly and needs the legs tightened or replaced.',
        furn.id,
        'Arts Block',
        'R-7',
        Priority.LOW,
        [S.ASSIGNED, S.IN_PROGRESS],
        t2.id,
      );
      await mkRequest(
        bob.id,
        'Socket sparking in office',
        'The wall socket next to the printer in the office sparks when plugging in.',
        elec.id,
        'Admin Block',
        'O-3',
        Priority.HIGH,
        [S.CANCELLED],
      );
      await mkRequest(
        bob.id,
        'Network port dead in Room 22',
        'The wall network port in Room 22 has no link light and no connectivity.',
        it.id,
        'Engineering Block',
        'R-22',
        Priority.MEDIUM,
        [],
      );
    });

    this.logger.log(
      `Seed complete (created: ${usersCreated} users, ${categoriesCreated} categories, ${requestsCreated} requests, ${feedbackCreated} feedback)`,
    );
  }
}
