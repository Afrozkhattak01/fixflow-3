import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Role } from '../common/enums';
import { CategoryEntity } from '../database/entities/category.entity';
import { UserEntity } from '../database/entities/user.entity';

export interface PublicUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  categoryIds: number[];
  createdAt: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    private readonly dataSource: DataSource,
  ) {}

  /** Never expose the password hash. Preserve the original API user shape. */
  toPublic(u: UserEntity): PublicUser {
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      categoryIds: (u.categories ?? []).map((c) => c.id).sort((a, b) => a - b),
      createdAt: u.createdAt instanceof Date ? u.createdAt.toISOString() : String(u.createdAt),
    };
  }

  async findById(id: number): Promise<UserEntity | undefined> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: { categories: true },
    });
    return user ?? undefined;
  }

  async findByEmail(email: string): Promise<UserEntity | undefined> {
    const normalized = email.trim().toLowerCase();
    const user = await this.usersRepository.findOne({
      where: { email: normalized },
      relations: { categories: true },
    });
    return user ?? undefined;
  }

  /** Login-only lookup that explicitly selects the hidden passwordHash column. */
  async findByEmailWithPassword(email: string): Promise<UserEntity | undefined> {
    const normalized = email.trim().toLowerCase();
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.categories', 'category')
      .where('user.email = :email', { email: normalized })
      .getOne();
    return user ?? undefined;
  }

  async findTechnician(id: number): Promise<UserEntity | undefined> {
    const user = await this.usersRepository.findOne({
      where: { id, role: Role.TECHNICIAN },
      relations: { categories: true },
    });
    return user ?? undefined;
  }

  async listTechnicians(): Promise<UserEntity[]> {
    return this.usersRepository.find({
      where: { role: Role.TECHNICIAN },
      relations: { categories: true },
      order: { id: 'ASC' },
    });
  }

  /** Public registration path: the role is hard-wired to REQUESTER. */
  async createRequester(fullName: string, email: string, passwordHash: string): Promise<UserEntity> {
    return this.createUser(fullName, email, passwordHash, Role.REQUESTER, []);
  }

  /** Used by the seeder / registration path (no HTTP route can pass a privileged role). */
  async createUser(
    fullName: string,
    email: string,
    passwordHash: string,
    role: Role,
    categoryIds: number[],
  ): Promise<UserEntity> {
    const normalized = email.trim().toLowerCase();
    const uniqueCategoryIds = [...new Set(categoryIds)];

    try {
      return await this.dataSource.transaction(async (manager) => {
        const existing = await manager.findOne(UserEntity, {
          where: { email: normalized },
        });
        if (existing) {
          throw new ConflictException('Email is already registered');
        }

        let categories: CategoryEntity[] = [];
        if (uniqueCategoryIds.length > 0) {
          categories = await manager.find(CategoryEntity, {
            where: { id: In(uniqueCategoryIds) },
          });
          if (categories.length !== uniqueCategoryIds.length) {
            throw new NotFoundException('One or more categories were not found');
          }
        }

        const user = manager.create(UserEntity, {
          fullName,
          email: normalized,
          passwordHash,
          role,
          categories,
        });

        const saved = await manager.save(UserEntity, user);
        const safeUser = { ...saved, categories } as Partial<UserEntity>;
        delete safeUser.passwordHash;
        return safeUser as UserEntity;
      });
    } catch (error: unknown) {
      const pgErr = error as { code?: string };
      if (pgErr?.code === '23505') {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }
}
