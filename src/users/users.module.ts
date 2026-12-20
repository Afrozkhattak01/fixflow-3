import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoryEntity } from '../database/entities/category.entity';
import { UserEntity } from '../database/entities/user.entity';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity, CategoryEntity])],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
