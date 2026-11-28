import { Inject, Injectable, Logger } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Priority, RequestStatus as S, Role } from '../common/enums';
import { FIXFLOW_STORE, FixflowStore } from '../storage/store.interface';

export const DEMO_PASSWORD = 'Demo12345';
export const DEMO_ACCOUNTS = [
  { email: 'alice@fixflow.test', role: Role.REQUESTER },
  { email: 'bob@fixflow.test', role: Role.REQUESTER },
  { email: 'tech1@fixflow.test', role: Role.TECHNICIAN, supports: 'Electrical, IT Support' },
  { email: 'tech2@fixflow.test', role: Role.TECHNICIAN, supports: 'Plumbing, Furniture' },
  { email: 'tech3@fixflow.test', role: Role.TECHNICIAN, supports: 'all four categories' },
  { email: 'dispatcher@fixflow.test', role: Role.DISPATCHER },
];

/** Reproducible seed: wipes the store, then loads the same demo data every time. */
@Injectable()
export class SeedService {
  private readonly logger = new Logger('Seed');
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixflowStore) {}

  run(): void {
    const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
    const t0 = Date.parse('2026-01-05T09:00:00.000Z');
    let tick = 0;
    const at = () => new Date(t0 + 3_600_000 * tick++).toISOString();
    this.store.atomic(() => {
      this.store.clear();
      const mkCat = (name: string, description: string) =>
        this.store.insert('categories', { name, description, active: true, createdAt: at() });
      const [elec, plumb, it, furn] = [
        mkCat('Electrical', 'Lighting, sockets, wiring and projector power faults'),
        mkCat('Plumbing', 'Leaks, blocked drains, taps and washroom fixtures'),
        mkCat('IT Support', 'Network, Wi-Fi, projector and computer lab problems'),
        mkCat('Furniture', 'Desks, chairs, whiteboards and fixtures in rooms'),
      ];
      const mkUser = (fullName: string, email: string, role: Role, categoryIds: number[] = []) =>
        this.store.insert('users', { fullName, email, passwordHash: hash, role, categoryIds, createdAt: at() });
      const alice = mkUser('Alice Requester', 'alice@fixflow.test', Role.REQUESTER);
      const bob = mkUser('Bob Requester', 'bob@fixflow.test', Role.REQUESTER);
      const t1 = mkUser('Tariq Technician', 'tech1@fixflow.test', Role.TECHNICIAN, [elec.id, it.id]);
      const t2 = mkUser('Sana Technician', 'tech2@fixflow.test', Role.TECHNICIAN, [plumb.id, furn.id]);
      const t3 = mkUser('Hamza Technician', 'tech3@fixflow.test', Role.TECHNICIAN, [elec.id, plumb.id, it.id, furn.id]);
      const disp = mkUser('Dina Dispatcher', 'dispatcher@fixflow.test', Role.DISPATCHER);

      /** Seeds a request and walks it through `path`, writing consistent history/assignments. */
      const mkRequest = (
        requesterId: number, title: string, description: string, categoryId: number, building: string,
        room: string, priority: Priority, path: S[], techId?: number,
      ) => {
        const created = at();
        let r = this.store.insert('requests', {
          title, description, categoryId, building, room, priority, status: S.OPEN, requesterId,
          assignedTechnicianId: null, resolvedByTechnicianId: null, resolutionNote: null, createdAt: created, updatedAt: created,
        });
        this.store.insert('history', { requestId: r.id, oldStatus: null, newStatus: S.OPEN, actorId: requesterId, at: created, note: 'Request created' });
        let prev = S.OPEN;
        for (const next of path) {
          const when = at();
          const patch: any = { status: next, updatedAt: when };
          let actor = requesterId;
          let note: string | null = null;
          if (next === S.ASSIGNED) {
            actor = disp.id; patch.assignedTechnicianId = techId; note = `Assigned to technician ${techId}`;
            this.store.insert('assignments', { requestId: r.id, technicianId: techId!, assignedById: disp.id, assignedAt: when, endedAt: null, endReason: null });
          } else if (next === S.IN_PROGRESS) actor = techId!;
          else if (next === S.RESOLVED) {
            actor = techId!; note = 'Fault repaired and tested with the requester present.';
            patch.resolutionNote = note; patch.resolvedByTechnicianId = techId;
          } else if (next === S.CLOSED) note = 'Completion confirmed by requester';
          else if (next === S.CANCELLED) note = 'Cancelled by requester';
          r = this.store.update('requests', r.id, patch);
          this.store.insert('history', { requestId: r.id, oldStatus: prev, newStatus: next, actorId: actor, at: when, note });
          prev = next;
        }
        return r;
      };

      mkRequest(alice.id, 'Projector flickering in Hall B', 'The ceiling projector in Lecture Hall B flickers and shuts off during lectures.', elec.id, 'Science Block', 'B-101', Priority.HIGH, []);
      mkRequest(alice.id, 'Leaking pipe in washroom', 'Water is dripping from the pipe under the washroom basin on the second floor.', plumb.id, 'Library', 'WR-2', Priority.MEDIUM, [S.ASSIGNED], t2.id);
      mkRequest(alice.id, 'Wi-Fi dropping in Computer Lab 4', 'Wi-Fi disconnects every few minutes for all machines in Computer Lab 4.', it.id, 'Engineering Block', 'Lab 4', Priority.MEDIUM, [S.ASSIGNED, S.IN_PROGRESS, S.RESOLVED], t1.id);
      const closed = mkRequest(alice.id, 'Broken chairs in seminar room', 'Three chairs in the seminar room have broken legs and are unsafe to use.', furn.id, 'Admin Block', 'S-12', Priority.LOW, [S.ASSIGNED, S.IN_PROGRESS, S.RESOLVED, S.CLOSED], t2.id);
      this.store.insert('feedback', { requestId: closed.id, requesterId: alice.id, technicianId: t2.id, rating: 4, comment: 'Fixed quickly.', createdAt: at() });
      mkRequest(bob.id, 'Desk wobbles in Room 7', 'The front desk in Room 7 wobbles badly and needs the legs tightened or replaced.', furn.id, 'Arts Block', 'R-7', Priority.LOW, [S.ASSIGNED, S.IN_PROGRESS], t2.id);
      mkRequest(bob.id, 'Socket sparking in office', 'The wall socket next to the printer in the office sparks when plugging in.', elec.id, 'Admin Block', 'O-3', Priority.HIGH, [S.CANCELLED]);
      mkRequest(bob.id, 'Network port dead in Room 22', 'The wall network port in Room 22 has no link light and no connectivity.', it.id, 'Engineering Block', 'R-22', Priority.MEDIUM, []);
      void t3;
    });
    this.logger.log('Seed data loaded (6 users, 4 categories, 7 requests, 1 feedback)');
  }
}
