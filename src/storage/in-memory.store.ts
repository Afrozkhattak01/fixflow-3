import { Injectable } from '@nestjs/common';
import { ENTITY_NAMES, EntityName, Entities, FixflowStore } from './store.interface';

type Tables = { [E in EntityName]: Map<number, Entities[E]> };
type Counters = Record<EntityName, number>;

@Injectable()
export class InMemoryStore implements FixflowStore {
  private tables = InMemoryStore.emptyTables();
  private counters = InMemoryStore.emptyCounters();
  private depth = 0;

  private static emptyTables(): Tables {
    return Object.fromEntries(ENTITY_NAMES.map((n) => [n, new Map()])) as unknown as Tables;
  }
  private static emptyCounters(): Counters {
    return Object.fromEntries(ENTITY_NAMES.map((n) => [n, 0])) as Counters;
  }

  /**
   * Node runs JS on one thread and this block contains no `await`, so no other request can run
   * between the checks and the writes inside `work`. Snapshot/restore adds all-or-nothing
   * behaviour: a failed action leaves request, assignment and history untouched.
   */
  atomic<T>(work: () => T): T {
    if (this.depth > 0) return work();
    const snapshot = ENTITY_NAMES.map((n) => [n, [...this.tables[n].values()].map((r) => structuredClone(r))] as const);
    const counters = { ...this.counters };
    this.depth++;
    try {
      return work();
    } catch (err) {
      const restored = InMemoryStore.emptyTables();
      for (const [n, rows] of snapshot) for (const r of rows as any[]) (restored[n] as Map<number, any>).set(r.id, r);
      this.tables = restored;
      this.counters = counters;
      throw err;
    } finally {
      this.depth--;
    }
  }

  insert<E extends EntityName>(entity: E, data: Omit<Entities[E], 'id'>): Entities[E] {
    const id = ++this.counters[entity];
    const record = { ...structuredClone(data), id } as Entities[E];
    (this.tables[entity] as Map<number, Entities[E]>).set(id, record);
    return structuredClone(record);
  }
  getById<E extends EntityName>(entity: E, id: number): Entities[E] | undefined {
    const r = (this.tables[entity] as Map<number, Entities[E]>).get(id);
    return r ? structuredClone(r) : undefined;
  }
  update<E extends EntityName>(entity: E, id: number, patch: Partial<Omit<Entities[E], 'id'>>): Entities[E] {
    const table = this.tables[entity] as Map<number, Entities[E]>;
    const current = table.get(id);
    if (!current) throw new Error(`${entity}#${id} does not exist`);
    const next = { ...current, ...structuredClone(patch), id } as Entities[E];
    table.set(id, next);
    return structuredClone(next);
  }
  find<E extends EntityName>(entity: E, predicate: (r: Entities[E]) => boolean = () => true): Entities[E][] {
    return [...(this.tables[entity] as Map<number, Entities[E]>).values()].filter(predicate).map((r) => structuredClone(r));
  }
  clear(): void {
    this.tables = InMemoryStore.emptyTables();
    this.counters = InMemoryStore.emptyCounters();
  }
}
