import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Product } from 'src/app/product/entities/product.entity';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import { Category } from 'src/app/category/entities/category.entity';
import { ProductVariantService } from 'src/app/product/product-variant.service';
import { assertOptionsWithVariants } from 'src/app/product/product-variant.validation';
import { DataSource, EntityManager, Not, Repository } from 'typeorm';
import {
  apiBadRequest,
  apiConflict,
  apiNotFound,
} from 'src/shared/helpers/api-i18n';
import { resolveVariantUnitPrice } from 'src/shared/utils/product.-price.util';
import { PinoLogger } from 'nestjs-pino';
import { LocaleService } from 'src/app/i18n/locale.service';
import { TranslationService } from 'src/app/i18n/translation.service';
import { StorageService } from 'src/app/storage/storage.service';

@Injectable()
export class ProductService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    private readonly dataSource: DataSource,
    private readonly variantService: ProductVariantService,
    private readonly storage: StorageService,
    private readonly cache: CacheService,
    private readonly locales: LocaleService,
    private readonly translations: TranslationService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(ProductService.name);
  }

  async create(dto: CreateProductDto) {
    const { options, variants, attributes, ...fields } = dto;
    delete fields.hasVariants; // derived from variants
    assertOptionsWithVariants(options, variants);

    const existingSlug = await this.productRepository.findOne({
      where: { slug: dto.slug },
    });

    if (existingSlug) {
      throw new ConflictException('Slug sản phẩm đã tồn tại');
    }

    const existingSku = await this.productRepository.findOne({
      where: { sku: dto.sku },
    });

    if (existingSku) {
      throw new ConflictException('Sku sản phẩm đã tồn tại');
    }

    const category = await this.categoryRepository.findOne({
      where: { id: dto.categoryId },
    });

    if (!category) {
      throw new BadRequestException('Danh mục không tồn tại');
    }

    const productId = await this.dataSource.transaction(async (manager) => {
      const hasVariants = (variants?.length ?? 0) > 0;
      const product = await manager.save(
        manager.create(Product, { ...fields, hasVariants }),
      );

      if (options) {
        await this.variantService.syncOptionsAndVariants(
          manager,
          product.id,
          options,
          variants,
        );
      }
      if (attributes) {
        await this.variantService.replaceAttributes(
          manager,
          product.id,
          attributes,
        );
      }
      if (hasVariants) {
        await this.syncVariantStock(manager, product.id);
      }

      return product.id;
    });

    await this.cache.invalidate(CATALOG_CACHE);
    return this.findOne(productId);
  }

  /** `findOne` through the cache and translated, for the product page. */
  async getDetail(id: string, localeCode?: string) {
    const locale = await this.locales.resolve(localeCode);
    return this.cache.wrap(
      CATALOG_CACHE,
      `product:${id}:${locale?.code ?? ''}`,
      async () => {
        const product = await this.findOne(id);
        return locale
          ? this.translations.localizeProductDetail(product, locale)
          : product;
      },
    );
  }

  async findOne(id: string) {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: {
        category: true,
        options: { values: true },
        variants: { optionValues: true },
        attributes: true,
        images: true,
      },
      order: {
        options: { displayOrder: 'ASC', values: { displayOrder: 'ASC' } },
        variants: { id: 'ASC' },
        attributes: { displayOrder: 'ASC' },
        images: { displayOrder: 'ASC', id: 'ASC' },
      },
    });
    if (!product) apiNotFound('Không tìm thấy sản phẩm');
    return this.toProductDetail(product);
  }

  async incrementView(id: string) {
    try {
      await this.productRepository.increment({ id }, 'viewCount', 1);
    } catch (error) {
      this.logger.error({
        msg: 'product.view.increment_failed',
        id,
        err: error as Error,
      });
    }
  }

  async findPricing(id: string) {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: { variants: { optionValues: { optionValue: true } } },
    });
    if (!product) apiNotFound('Không tìm thấy sản phẩm');

    return {
      price: product.price,
      compareAtPrice: product.compareAtPrice,
      stockQuantity: product.stockQuantity,
      variantPricing: (product.variants ?? [])
        .filter((variant) => variant.isActive)
        .map((variant) => ({
          id: variant.id,
          price: resolveVariantUnitPrice(product, variant),
          compareAtPrice: variant.compareAtPrice,
          stockQuantity: variant.stockQuantity,
        })),
    };
  }

  async update(id: string, dto: UpdateProductDto) {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) apiNotFound('Không tìm thấy sản phẩm');

    const { options, variants, attributes, ...fields } = dto;
    delete fields.hasVariants; // derived from variants
    assertOptionsWithVariants(options, variants);

    if (dto.slug) {
      const dup = await this.productRepository.findOne({
        where: { slug: dto.slug, id: Not(id) },
      });
      if (dup) apiConflict('Slug sản phẩm đã tồn tại');
    }

    if (dto.sku) {
      const dup = await this.productRepository.findOne({
        where: { sku: dto.sku, id: Not(id) },
      });
      if (dup) apiConflict('SKU sản phẩm đã tồn tại');
    }

    if (dto.categoryId) {
      const category = await this.categoryRepository.findOne({
        where: { id: dto.categoryId },
      });
      if (!category) apiBadRequest('Danh mục không tồn tại');
    }

    await this.dataSource.transaction(async (manager) => {
      if (Object.keys(fields).length > 0) {
        await manager.update(Product, id, fields);
      }

      let hasVariants = product.hasVariants;
      if (options) {
        await this.variantService.syncOptionsAndVariants(
          manager,
          id,
          options,
          variants,
        );
        hasVariants = variants.length > 0;
        await manager.update(Product, id, { hasVariants });
      }
      if (attributes) {
        await this.variantService.replaceAttributes(manager, id, attributes);
      }
      // Recompute even when only product fields changed, so a stockQuantity
      // sent for a product with variants cannot drift from their sum.
      if (hasVariants) {
        await this.syncVariantStock(manager, id);
      }
    });

    await this.cache.invalidate(CATALOG_CACHE);
    return this.findOne(id);
  }

  async remove(id: string) {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) apiNotFound('Không tìm thấy sản phẩm');
    await this.productRepository.softDelete(id);
    await this.cache.invalidate(CATALOG_CACHE);
    return { success: true };
  }

  /** A product with variants stocks what its active variants stock. */
  private async syncVariantStock(manager: EntityManager, productId: string) {
    const stockQuantity = await this.variantService.sumActiveVariantStock(
      manager,
      productId,
    );
    await manager.update(Product, productId, { stockQuantity });
  }

  /** Flattens each variant's option values to { option, value, label } in option order. */
  private toProductDetail(product: Product) {
    const options = product.options ?? [];
    const valueIndex = new Map<
      string,
      {
        optionOrder: number;
        optionId: string;
        option: string;
        value: string;
        label: string;
      }
    >();
    options.forEach((option, optionOrder) => {
      for (const value of option.values ?? []) {
        valueIndex.set(value.id, {
          optionOrder,
          optionId: option.id,
          option: option.name,
          value: value.value,
          label: value.label,
        });
      }
    });

    return {
      ...product,
      images: (product.images ?? []).map((image) => ({
        id: image.id,
        variantId: image.variantId,
        imageUrl: this.storage.publicUrl(image.imageKey),
        altText: image.altText,
        displayOrder: image.displayOrder,
        isPrimary: image.isPrimary,
      })),
      variants: (product.variants ?? []).map(
        ({ optionValues, ...variant }) => ({
          ...variant,
          optionValues: (optionValues ?? [])
            .map((link) => ({
              optionValueId: link.optionValueId,
              ...valueIndex.get(link.optionValueId),
            }))
            .filter((selection) => selection.option !== undefined)
            .sort((a, b) => a.optionOrder - b.optionOrder)
            .map(({ optionValueId, optionId, option, value, label }) => ({
              optionValueId,
              optionId,
              option,
              value,
              label,
            })),
        }),
      ),
    };
  }
}
