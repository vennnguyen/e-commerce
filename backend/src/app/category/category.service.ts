import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from './entities/category.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Not, Repository } from 'typeorm';
import { Product } from '../product/entities/product.entity';
import { LocaleService } from '../i18n/locale.service';
import { TranslationService } from '../i18n/translation.service';

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly cache: CacheService,
    private readonly locales: LocaleService,
    private readonly translations: TranslationService,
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
    const saved = await this.categoryRepository.save(category);
    await this.cache.invalidate(CATALOG_CACHE);
    return saved;
  }

  /**
   * Active categories, translated when `locale` is another active language.
   * Admins may ask for the hidden ones too, always in the original texts.
   */
  async findAll(options: { includeInactive?: boolean; locale?: string } = {}) {
    const load = (where: FindOptionsWhere<Category>) =>
      this.categoryRepository.find({
        where,
        order: { displayOrder: 'ASC', createdAt: 'DESC' },
      });
    if (options.includeInactive) return load({});
    const locale = await this.locales.resolve(options.locale);
    return this.cache.wrap(
      CATALOG_CACHE,
      `categories:${locale?.code ?? ''}`,
      async () => {
        const categories = await load({ isActive: true });
        return locale
          ? this.translations.localizeCategories(categories, locale)
          : categories;
      },
    );
  }

  async findOne(id: string, localeCode?: string) {
    const locale = await this.locales.resolve(localeCode);
    return this.cache.wrap(
      CATALOG_CACHE,
      `category:${id}:${locale?.code ?? ''}`,
      async () => {
        const category = await this.loadActive(id);
        if (!locale) return category;
        const [translated] = await this.translations.localizeCategories(
          [category],
          locale,
        );
        return translated;
      },
    );
  }

  private async loadActive(id: string) {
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
    await this.cache.invalidate(CATALOG_CACHE);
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
    await this.cache.invalidate(CATALOG_CACHE);
    return { success: true, message: 'Danh mục đã được xóa thành công' };
  }
}
