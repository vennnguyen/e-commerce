import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import { Favorite } from 'src/app/favorite/entities/favorite.entity';
import { SortBy } from 'src/app/product/dto/search-product.dto';
import { Product } from 'src/app/product/entities/product.entity';
import { ProductImage } from 'src/app/product-image/entities/product-image.entity';
import { StorageService } from 'src/app/storage/storage.service';
import { Repository, SelectQueryBuilder } from 'typeorm';

export interface ProductSearchBody {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  sku: string;
  isActive: boolean;
  isFeatured: boolean;
  hasVariants: boolean;
  categoryId: string;
  categoryName: string;
  ratingAverage: number;
  reviewCount: number;
  viewCount: number;
  /** Primary image, or null when the product has none. */
  imageUrl: string | null;
}

export interface SearchResult {
  products: ProductSearchBody[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SearchOptions {
  page?: number;
  limit?: number;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  isActive?: boolean;
  sortBy?: SortBy;
}

type ProductWithImage = Product & { primaryImage?: ProductImage | null };

/** Escapes LIKE wildcards so user input is matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

@Injectable()
export class ProductSearchService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly storage: StorageService,
    private readonly cache: CacheService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(ProductSearchService.name);
  }

  /**
   * Products with their category and primary image. Soft-deleted products are
   * excluded automatically by TypeORM. Both joins are to-one (the primary image
   * is unique per product), so offset/limit paginate rows correctly.
   */
  private baseQuery(): SelectQueryBuilder<Product> {
    return this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndMapOne(
        'product.primaryImage',
        ProductImage,
        'image',
        'image.productId = product.id AND image.isPrimary = true',
      );
  }

  /** The category itself plus all of its (non-deleted) descendants. */
  private async categoryTreeIds(categoryId: string): Promise<string[]> {
    const rows: Array<{ id: string }> = await this.productRepository.query(
      `WITH RECURSIVE tree AS (
         SELECT id FROM category WHERE id = $1 AND deleted_at IS NULL
         UNION
         SELECT child.id FROM category child
         JOIN tree ON child.parent_id = tree.id
         WHERE child.deleted_at IS NULL
       )
       SELECT id FROM tree`,
      [categoryId],
    );
    return rows.map((row) => row.id);
  }

  private applySorting(
    queryBuilder: SelectQueryBuilder<Product>,
    sortBy: SortBy,
    query?: string,
  ): void {
    switch (sortBy) {
      case SortBy.PRICE_ASC:
        queryBuilder.orderBy('product.price', 'ASC');
        break;
      case SortBy.PRICE_DESC:
        queryBuilder.orderBy('product.price', 'DESC');
        break;
      case SortBy.RATING_DESC:
        queryBuilder
          .orderBy('product.ratingAverage', 'DESC')
          .addOrderBy('product.reviewCount', 'DESC');
        break;
      case SortBy.POPULAR:
        queryBuilder.orderBy('product.viewCount', 'DESC');
        break;
      case SortBy.NAME_ASC:
        queryBuilder.orderBy('product.name', 'ASC');
        break;
      case SortBy.NAME_DESC:
        queryBuilder.orderBy('product.name', 'DESC');
        break;
      case SortBy.CREATED_DESC:
        queryBuilder.orderBy('product.createdAt', 'DESC');
        break;
      case SortBy.RELEVANCE:
      default:
        if (query && query.trim()) {
          const normalizedQuery = query.trim().toLowerCase();
          queryBuilder
            .addSelect(
              `CASE
              WHEN LOWER(product.name) = :exactQuery THEN 1
              WHEN LOWER(product.name) LIKE :startQuery THEN 2
              WHEN LOWER(product.sku) = :exactQuery THEN 3
              WHEN LOWER(category.name) = :exactQuery THEN 4
              WHEN LOWER(product.shortDescription) LIKE :startQuery THEN 5
              ELSE 6
            END`,
              'relevance_score',
            )
            .setParameter('exactQuery', normalizedQuery)
            .setParameter('startQuery', `${escapeLike(normalizedQuery)}%`)
            .orderBy('relevance_score', 'ASC')
            .addOrderBy('product.name', 'ASC');
        } else {
          queryBuilder.orderBy('product.createdAt', 'DESC');
        }
        break;
    }
    // Tie-breaker: without a total order, rows with equal sort keys can move
    // between pages and show up twice or not at all.
    queryBuilder.addOrderBy('product.id', 'DESC');
  }

  private transformToSearchBody(
    products: ProductWithImage[],
  ): ProductSearchBody[] {
    return products.map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      shortDescription: product.shortDescription ?? '',
      description: product.description ?? '',
      price: product.price,
      compareAtPrice: product.compareAtPrice ?? null,
      stockQuantity: product.stockQuantity,
      sku: product.sku,
      isActive: product.isActive,
      isFeatured: product.isFeatured,
      hasVariants: product.hasVariants,
      categoryId: product.categoryId,
      categoryName: product.category?.name ?? '',
      ratingAverage: product.ratingAverage,
      reviewCount: product.reviewCount,
      viewCount: product.viewCount,
      imageUrl: this.storage.publicUrl(product.primaryImage?.imageKey),
    }));
  }

  private async paginate(
    queryBuilder: SelectQueryBuilder<Product>,
    page: number,
    limit: number,
  ): Promise<SearchResult> {
    const [products, total] = await queryBuilder
      .offset((page - 1) * limit)
      .limit(limit)
      .getManyAndCount();

    return {
      products: this.transformToSearchBody(products),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Only plain listings (category, page, sort) are cached. Free text and price
   * ranges have endless combinations: they would fill Redis and rarely hit.
   */
  searchProducts(
    query: string | undefined,
    options: SearchOptions = {},
  ): Promise<SearchResult> {
    const load = () => this.queryProducts(query, options);
    const { minPrice, maxPrice, ...listing } = options;
    if (query?.trim() || minPrice !== undefined || maxPrice !== undefined) {
      return load();
    }
    const key = JSON.stringify([
      listing.page,
      listing.limit,
      listing.categoryId,
      listing.isActive,
      listing.sortBy,
    ]);
    return this.cache.wrap(CATALOG_CACHE, `list:${key}`, load);
  }

  private async queryProducts(
    query: string | undefined,
    options: SearchOptions,
  ): Promise<SearchResult> {
    const {
      page = 1,
      limit = 20,
      categoryId,
      minPrice,
      maxPrice,
      isActive = true,
      sortBy = SortBy.RELEVANCE,
    } = options;

    const queryBuilder = this.baseQuery();

    if (query && query.trim()) {
      const searchTerm = `%${escapeLike(query.trim().toLowerCase())}%`;
      queryBuilder.andWhere(
        '(LOWER(product.name) LIKE :searchTerm OR ' +
          'LOWER(product.shortDescription) LIKE :searchTerm OR ' +
          'LOWER(product.description) LIKE :searchTerm OR ' +
          'LOWER(product.sku) LIKE :searchTerm OR ' +
          'LOWER(category.name) LIKE :searchTerm)',
        { searchTerm },
      );
    }

    if (isActive !== undefined) {
      queryBuilder.andWhere('product.isActive = :isActive', { isActive });
    }

    if (categoryId) {
      const categoryIds = await this.categoryTreeIds(categoryId);
      if (!categoryIds.length) {
        return { products: [], total: 0, page, limit, totalPages: 0 };
      }
      queryBuilder.andWhere('product.categoryId IN (:...categoryIds)', {
        categoryIds,
      });
    }

    if (minPrice !== undefined) {
      queryBuilder.andWhere('product.price >= :minPrice', { minPrice });
    }

    if (maxPrice !== undefined) {
      queryBuilder.andWhere('product.price <= :maxPrice', { maxPrice });
    }

    this.applySorting(queryBuilder, sortBy, query);

    return this.paginate(queryBuilder, page, limit);
  }

  async suggest(
    query: string,
    size = 5,
  ): Promise<Array<{ name: string; slug: string }>> {
    try {
      if (!query || !query.trim()) {
        return [];
      }

      const searchTerm = `${escapeLike(query.trim().toLowerCase())}%`;

      const products = await this.productRepository
        .createQueryBuilder('product')
        .select(['product.name', 'product.slug'])
        .where('product.isActive = :isActive', { isActive: true })
        .andWhere('LOWER(product.name) LIKE :searchTerm', { searchTerm })
        .orderBy('product.viewCount', 'DESC')
        .addOrderBy('product.name', 'ASC')
        .limit(size)
        .getMany();

      return products.map((product) => ({
        name: product.name,
        slug: product.slug,
      }));
    } catch (error) {
      this.logger.error({
        msg: 'product.suggest.failed',
        query,
        err: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  /** Active featured products, newest first. */
  async getFeatured(limit = 8): Promise<SearchResult> {
    const queryBuilder = this.baseQuery()
      .where('product.isFeatured = :featured', { featured: true })
      .andWhere('product.isActive = :isActive', { isActive: true })
      .orderBy('product.createdAt', 'DESC')
      .addOrderBy('product.id', 'DESC');

    return this.cache.wrap(CATALOG_CACHE, `featured:${limit}`, () =>
      this.paginate(queryBuilder, 1, limit),
    );
  }

  /** Active products the user saved, most recently saved first. */
  getFavorites(userId: string, page = 1, limit = 12): Promise<SearchResult> {
    const queryBuilder = this.baseQuery()
      .innerJoin(
        Favorite,
        'favorite',
        'favorite.productId = product.id AND favorite.userId = :userId',
        { userId },
      )
      .where('product.isActive = :isActive', { isActive: true })
      .orderBy('favorite.createdAt', 'DESC')
      .addOrderBy('favorite.id', 'DESC');

    return this.paginate(queryBuilder, page, limit);
  }

  /** Newest active products for the landing page. */
  async getLanding(limit = 8): Promise<SearchResult> {
    const queryBuilder = this.baseQuery()
      .where('product.isActive = :isActive', { isActive: true })
      .orderBy('product.createdAt', 'DESC')
      .addOrderBy('product.id', 'DESC');

    return this.cache.wrap(CATALOG_CACHE, `landing:${limit}`, () =>
      this.paginate(queryBuilder, 1, limit),
    );
  }
}
