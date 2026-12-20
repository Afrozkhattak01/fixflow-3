import { Module } from '@nestjs/common';
import { InMemoryStore } from './in-memory.store';
import { FIXFLOW_STORE } from './store.interface';

/** Binds the FIXFLOW_STORE token to the in-memory implementation and exports it. */
@Module({
  providers: [{ provide: FIXFLOW_STORE, useClass: InMemoryStore }],
  exports: [FIXFLOW_STORE],
})
export class StorageModule {}
