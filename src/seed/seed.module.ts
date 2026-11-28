import { Module, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageModule } from '../storage/storage.module';
import { SeedService } from './seed.service';

@Module({ imports: [StorageModule], providers: [SeedService], exports: [SeedService] })
export class SeedModule implements OnApplicationBootstrap {
  constructor(private readonly seed: SeedService, private readonly config: ConfigService) {}
  /** In-memory data vanishes on exit, so the demo data is loaded when the process boots. */
  onApplicationBootstrap() {
    if (this.config.get('SEED_ON_START', 'true') !== 'false') this.seed.run();
  }
}
