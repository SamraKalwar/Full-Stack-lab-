import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FIXFLOW_STORE } from '../common/constants/tokens';
import { CategoryRecord, FixFlowStore } from '../storage/fixflow-store.interface';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async listActive(): Promise<CategoryRecord[]> {
    return this.store.listCategories(true);
  }

  async create(dto: CreateCategoryDto): Promise<CategoryRecord> {
    return this.store.withTransaction(async (tx) => {
      const existing = await tx.findCategoryByName(dto.name);
      if (existing) {
        throw new ConflictException(`Category "${dto.name}" already exists`);
      }

      return tx.createCategory({
        name: dto.name,
        description: dto.description,
        active: dto.active ?? true,
      });
    });
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<CategoryRecord> {
    if (
      dto.name === undefined &&
      dto.description === undefined &&
      dto.active === undefined
    ) {
      throw new BadRequestException('Update body must contain at least one valid field');
    }

    return this.store.withTransaction(async (tx) => {
      const existing = await tx.findCategoryById(id);
      if (!existing) {
        throw new NotFoundException(`Category #${id} not found`);
      }

      if (dto.name !== undefined) {
        const duplicate = await tx.findCategoryByName(dto.name);
        if (duplicate && duplicate.id !== id) {
          throw new ConflictException(`Category "${dto.name}" already exists`);
        }
      }

      const updated = await tx.updateCategory(id, {
        name: dto.name,
        description: dto.description,
        active: dto.active,
      });
      if (!updated) {
        throw new NotFoundException(`Category #${id} not found`);
      }
      return updated;
    });
  }
}
