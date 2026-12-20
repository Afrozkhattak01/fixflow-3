import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoryEntity } from '../database/entities/category.entity';
import { CreateCategoryDto, UpdateCategoryDto } from './categories.dto';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(CategoryEntity)
    private readonly categoriesRepository: Repository<CategoryEntity>,
  ) {}

  async listActive(): Promise<CategoryEntity[]> {
    return this.categoriesRepository.find({
      where: { active: true },
      order: { id: 'ASC' },
    });
  }

  async findById(id: number): Promise<CategoryEntity | undefined> {
    return (await this.categoriesRepository.findOne({ where: { id } })) ?? undefined;
  }

  async create(dto: CreateCategoryDto): Promise<CategoryEntity> {
    const name = dto.name.trim();

    const existing = await this.categoriesRepository
      .createQueryBuilder('category')
      .where('LOWER(category.name) = LOWER(:name)', { name })
      .getOne();

    if (existing) {
      throw new ConflictException('A category with this name already exists');
    }

    const category = this.categoriesRepository.create({
      name,
      description: dto.description,
      active: dto.active ?? true,
    });

    try {
      return await this.categoriesRepository.save(category);
    } catch (error: any) {
      if (error?.code === '23505') {
        throw new ConflictException('A category with this name already exists');
      }
      throw error;
    }
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<CategoryEntity> {
    const current = await this.findById(id);

    if (!current) {
      throw new NotFoundException('Category not found');
    }

    const patch: Partial<CategoryEntity> = {};

    if (dto.name !== undefined) patch.name = dto.name.trim();
    if (dto.description !== undefined) patch.description = dto.description;
    if (dto.active !== undefined) patch.active = dto.active;

    if (Object.keys(patch).length === 0) {
      throw new BadRequestException('Update body must contain at least one field');
    }

    if (patch.name !== undefined) {
      const existing = await this.categoriesRepository
        .createQueryBuilder('category')
        .where('LOWER(category.name) = LOWER(:name)', { name: patch.name })
        .andWhere('category.id != :id', { id })
        .getOne();

      if (existing) {
        throw new ConflictException('A category with this name already exists');
      }
    }

    Object.assign(current, patch);

    try {
      return await this.categoriesRepository.save(current);
    } catch (error: any) {
      if (error?.code === '23505') {
        throw new ConflictException('A category with this name already exists');
      }
      throw error;
    }
  }
}
