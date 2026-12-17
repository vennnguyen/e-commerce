import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from './entities/category.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { Product } from '../product/entities/product.entity';

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}
  async create(dto: CreateCategoryDto) {
    await this.assertSlugFree(dto.slug);

    if (dto.parentId) {
      const parentCategory = await this.categoryRepository.findOne({
        where: { id: dto.parentId },
      });
      if (!parentCategory) {
        throw new BadRequestException('Danh mục cha không tồn tại');
      }
    }
    const category = this.categoryRepository.create(dto);
    return this.categoryRepository.save(category);
  }

  /** Active categories; admins may ask for the hidden ones too. */
  async findAll(options: { includeInactive?: boolean } = {}) {
    return await this.categoryRepository.find({
      where: options.includeInactive ? {} : { isActive: true },
      order: { displayOrder: 'ASC', createdAt: 'DESC' },
    });
  }

  async findOne(id: string) {
    const category = await this.categoryRepository.findOne({
      where: { id, isActive: true },
      relations: { children: true },
    });
    if (!category) {
      throw new NotFoundException('Không tìm thấy danh mục với ID đã cho');
    }
    return category;
  }

  async update(id: string, updateCategoryDto: UpdateCategoryDto) {
    const existingCategory = await this.categoryRepository.findOne({
      where: { id },
    });
    if (!existingCategory) {
      throw new NotFoundException('Không tìm thấy danh mục');
    }
    if (updateCategoryDto.slug) {
      await this.assertSlugFree(updateCategoryDto.slug, id);
    }
    if (updateCategoryDto.parentId) {
      if (updateCategoryDto.parentId === id) {
        throw new BadRequestException('Danh mục cha không thể là chính nó');
      }
      const parentCategory = await this.categoryRepository.findOne({
        where: { id: updateCategoryDto.parentId },
      });
      if (!parentCategory) {
        throw new BadRequestException('Danh mục cha không tồn tại');
      }
      await this.assertNotDescendant(id, parentCategory);
    }
    await this.categoryRepository.update(id, updateCategoryDto);
    // Not findOne(): that hides inactive categories, and this one may just
    // have been hidden.
    return this.categoryRepository.findOne({
      where: { id },
      relations: { children: true },
    });
  }

  /**
   * The slug column is unique even across soft-deleted rows, so a deleted
   * category's slug is taken too (else the insert fails with a 500).
   */
  private async assertSlugFree(slug: string, exceptId?: string) {
    const taken = await this.categoryRepository.findOne({
      where: exceptId ? { slug, id: Not(exceptId) } : { slug },
      withDeleted: true,
      select: { id: true, deletedAt: true },
    });
    if (!taken) return;
    throw new ConflictException(
      taken.deletedAt
        ? 'Slug đang được dùng bởi một danh mục đã xóa'
        : 'Slug đã tồn tại',
    );
  }

  /** Moving a category under one of its own descendants would make a cycle. */
  private async assertNotDescendant(id: string, newParent: Category) {
    let current: Category | null = newParent;
    for (let depth = 0; current?.parentId && depth < 50; depth += 1) {
      if (current.parentId === id) {
        throw new BadRequestException(
          'Không thể chuyển danh mục vào bên trong danh mục con của nó',
        );
      }
      current = await this.categoryRepository.findOne({
        where: { id: current.parentId },
        withDeleted: true,
      });
    }
  }

  async remove(id: string) {
    const existingCategory = await this.categoryRepository.findOne({
      where: { id },
    });
    if (!existingCategory) {
      throw new NotFoundException('Không tìm thấy danh mục');
    }
    const childCategories = await this.categoryRepository.count({
      where: { parentId: id },
    });
    if (childCategories > 0) {
      throw new ConflictException('Không thể xóa danh mục có danh mục con');
    }
    const productCount = await this.productRepository.count({
      where: { categoryId: id },
    });
    if (productCount > 0) {
      throw new ConflictException('Không thể xóa danh mục có sản phẩm');
    }
    await this.categoryRepository.softDelete(id);
    return { success: true, message: 'Danh mục đã được xóa thành công' };
  }
}
