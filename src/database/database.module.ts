import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  UserEntity,
  CategoryEntity,
  RequestEntity,
  AssignmentEntity,
  HistoryEntity,
  FeedbackEntity,
} from './entities';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('DB_HOST', 'localhost'),
        port: Number(config.get<string>('DB_PORT', '5432')),
        username: config.get<string>('DB_USERNAME'),
        password: String(config.get<string>('DB_PASSWORD') ?? ''),
        database: config.get<string>('DB_DATABASE'),
        entities: [
          UserEntity,
          CategoryEntity,
          RequestEntity,
          AssignmentEntity,
          HistoryEntity,
          FeedbackEntity,
        ],
        synchronize:
          config.get<string>('NODE_ENV', 'development') !== 'production' &&
          config.get<string>('DB_SYNCHRONIZE', 'true') !== 'false',
        autoLoadEntities: true,
      }),
    }),
  ],
})
export class DatabaseModule {}
