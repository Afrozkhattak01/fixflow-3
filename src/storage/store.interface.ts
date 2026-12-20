import { Priority, RequestStatus, Role } from '../common/enums';

export const FIXFLOW_STORE = Symbol('FIXFLOW_STORE');

export interface UserRecord {
  id: number; fullName: string; email: string; passwordHash: string; role: Role;
  /** Category ids a technician supports (empty for other roles). */
  categoryIds: number[]; createdAt: string;
}
export interface CategoryRecord { id: number; name: string; description: string; active: boolean; createdAt: string }
export interface RequestRecord {
  id: number; title: string; description: string; categoryId: number; building: string; room: string;
  priority: Priority; status: RequestStatus; requesterId: number;
  assignedTechnicianId: number | null;
  /** Technician who completed the latest RESOLVE; basis for feedback attribution. */
  resolvedByTechnicianId: number | null;
  resolutionNote: string | null; createdAt: string; updatedAt: string;
}
export interface AssignmentRecord {
  id: number; requestId: number; technicianId: number; assignedById: number;
  assignedAt: string; endedAt: string | null; endReason: 'REOPENED' | null;
}
export interface HistoryRecord {
  id: number; requestId: number; oldStatus: RequestStatus | null; newStatus: RequestStatus;
  actorId: number; at: string; note: string | null;
}
export interface FeedbackRecord {
  id: number; requestId: number; requesterId: number; technicianId: number;
  rating: number; comment: string | null; createdAt: string;
}

export interface Entities {
  users: UserRecord; categories: CategoryRecord; requests: RequestRecord;
  assignments: AssignmentRecord; history: HistoryRecord; feedback: FeedbackRecord;
}
export type EntityName = keyof Entities;
export const ENTITY_NAMES: EntityName[] = ['users', 'categories', 'requests', 'assignments', 'history', 'feedback'];

/**
 * Typed storage contract injected via FIXFLOW_STORE. All operations are synchronous so that a
 * check-and-update sequence wrapped in atomic() cannot be interleaved with another request.
 * A database implementation would implement atomic() with a transaction (e.g. SERIALIZABLE or
 * row locks) and make the other methods async.
 */
export interface FixflowStore {
  /** Runs `work` indivisibly. If it throws, every change made inside is rolled back. */
  atomic<T>(work: () => T): T;
  /** Inserts a record; the store assigns a stable, never-reused id per entity type. */
  insert<E extends EntityName>(entity: E, data: Omit<Entities[E], 'id'>): Entities[E];
  getById<E extends EntityName>(entity: E, id: number): Entities[E] | undefined;
  update<E extends EntityName>(entity: E, id: number, patch: Partial<Omit<Entities[E], 'id'>>): Entities[E];
  find<E extends EntityName>(entity: E, predicate?: (record: Entities[E]) => boolean): Entities[E][];
  /** Removes all data and resets id counters (used by the seeder). */
  clear(): void;
}
