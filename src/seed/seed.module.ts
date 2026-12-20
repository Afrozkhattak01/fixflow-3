import { Logger, Module, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssignmentEntity } from '../database/entities/assignment.entity';
import { CategoryEntity } from '../database/entities/category.entity';
import { FeedbackEntity } from '../database/entities/feedback.entity';
import { HistoryEntity } from '../database/entities/history.entity';
import { RequestEntity } from '../database/entities/request.entity';
import { UserEntity } from '../database/entities/user.entity';
import { SeedService } from './seed.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserEntity,
      CategoryEntity,
      RequestEntity,
      AssignmentEntity,
      HistoryEntity,
      FeedbackEntity,
    ]),
  ],
  providers: [SeedService],
  exports: [SeedService],
})
export class SeedModule implements OnApplicationBootstrap {
  private readonly logger = new Logger('SeedModule');

  constructor(
    private readonly seed: SeedService,
    private readonly config: ConfigService,
  ) {}

  /** Only seed automatically when SEED_ON_START is explicitly set to 'true'. */
  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get<string>('SEED_ON_START', 'false') === 'true') {
      this.logger.log('SEED_ON_START=true; running idempotent seed...');
      await this.seed.run();
    }
  }
}
