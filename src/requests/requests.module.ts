import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesModule } from '../categories/categories.module';
import { AssignmentEntity } from '../database/entities/assignment.entity';
import { CategoryEntity } from '../database/entities/category.entity';
import { FeedbackEntity } from '../database/entities/feedback.entity';
import { HistoryEntity } from '../database/entities/history.entity';
import { RequestEntity } from '../database/entities/request.entity';
import { UserEntity } from '../database/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { FeedbackService } from './feedback.service';
import { RequestAccessPolicy } from './request-access.policy';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RequestEntity,
      AssignmentEntity,
      HistoryEntity,
      FeedbackEntity,
      UserEntity,
      CategoryEntity,
    ]),
    CategoriesModule,
    UsersModule,
  ],
  controllers: [RequestsController],
  providers: [RequestsService, FeedbackService, RequestAccessPolicy],
  exports: [RequestsService],
})
export class RequestsModule {}
