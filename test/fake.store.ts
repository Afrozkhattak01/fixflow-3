import { Entities, EntityName, FixflowStore } from '../src/storage/store.interface';

/** A deliberately tiny alternative FixflowStore: plain arrays, no cloning, no rollback. */
export class FakeStore implements FixflowStore {
  calls = 0;
  private rows: Record<string, any[]> = {};
  private ids: Record<string, number> = {};
  atomic<T>(work: () => T): T { this.calls++; return work(); }
  insert<E extends EntityName>(e: E, data: Omit<Entities[E], 'id'>): Entities[E] {
    this.calls++;
    const rec = { ...data, id: (this.ids[e] = (this.ids[e] ?? 0) + 1) } as Entities[E];
    (this.rows[e] ??= []).push(rec);
    return rec;
  }
  getById<E extends EntityName>(e: E, id: number) { this.calls++; return (this.rows[e] ?? []).find((r) => r.id === id) as Entities[E] | undefined; }
  update<E extends EntityName>(e: E, id: number, patch: Partial<Entities[E]>) { this.calls++; return Object.assign(this.getById(e, id)!, patch); }
  find<E extends EntityName>(e: E, p: (r: Entities[E]) => boolean = () => true) { this.calls++; return (this.rows[e] ?? []).filter(p) as Entities[E][]; }
  clear() { this.rows = {}; this.ids = {}; }
}
