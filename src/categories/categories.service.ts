import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CategoryRecord, FIXFLOW_STORE, FixflowStore } from '../storage/store.interface';
import { CreateCategoryDto, UpdateCategoryDto } from './categories.dto';

@Injectable()
export class CategoriesService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixflowStore) {}

  listActive(): CategoryRecord[] {
    return this.store.find('categories', (c) => c.active).sort((a, b) => a.id - b.id);
  }

  findById(id: number): CategoryRecord | undefined {
    return this.store.getById('categories', id);
  }

  private nameTaken(name: string, exceptId?: number): boolean {
    const n = name.toLowerCase();
    return this.store.find('categories', (c) => c.id !== exceptId && c.name.toLowerCase() === n).length > 0;
  }

  create(dto: CreateCategoryDto): CategoryRecord {
    return this.store.atomic(() => {
      if (this.nameTaken(dto.name)) throw new ConflictException('A category with this name already exists');
      return this.store.insert('categories', {
        name: dto.name, description: dto.description, active: dto.active ?? true, createdAt: new Date().toISOString(),
      });
    });
  }

  /** Also used to deactivate (active=false). Historical requests keep their categoryId. */
  update(id: number, dto: UpdateCategoryDto): CategoryRecord {
    return this.store.atomic(() => {
      const current = this.findById(id);
      if (!current) throw new NotFoundException('Category not found');
      const patch: Partial<CategoryRecord> = {};
      if (dto.name !== undefined) patch.name = dto.name;
      if (dto.description !== undefined) patch.description = dto.description;
      if (dto.active !== undefined) patch.active = dto.active;
      if (Object.keys(patch).length === 0) throw new BadRequestException('Update body must contain at least one field');
      if (patch.name !== undefined && this.nameTaken(patch.name, id)) {
        throw new ConflictException('A category with this name already exists');
      }
      return this.store.update('categories', id, patch);
    });
  }
}
