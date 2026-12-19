import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import { OrderItem } from 'src/app/order/entities/order-item.entity';
import { OrderStatus } from 'src/app/order/order.constants';
import { Product } from 'src/app/product/entities/product.entity';
import type { User } from 'src/app/user/entities/user.entity';
import {
  apiBadRequest,
  apiConflict,
  apiNotFound,
} from 'src/shared/helpers/api-i18n';
import {
  isAdmin,
  requireRegistered,
} from 'src/shared/helpers/require-registered';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { CreateReviewDto } from './dto/create-review.dto';
import {
  ProductReviewQueryDto,
  ReviewPageQueryDto,
} from './dto/review-query.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { Review } from './entities/review.entity';

/** What anyone may see: no user id, email or order id. */
export interface ReviewView {
  id: string;
  productId: string;
  rating: number;
  comment: string | null;
  authorName: string;
  /** The author received this product in a delivered order. */
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminReviewView extends ReviewView {
  productName: string;
  userId: string;
  authorEmail: string;
  orderId: string | null;
}

export interface ReviewSummary {
  average: number;
  count: number;
  /** Number of reviews per star, keys 1 to 5. */
  breakdown: Record<number, number>;
}

const GUEST_MESSAGE = 'Vui lòng đăng nhập để đánh giá sản phẩm';

@Injectable()
export class ReviewService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    private readonly dataSource: DataSource,
    private readonly cache: CacheService,
  ) {}

  // --- reads ---

  /** Public list, newest first. `viewer` also gets their own review. */
  async listForProduct(
    productId: string,
    query: ProductReviewQueryDto,
    viewer: User | null,
  ) {
    const { page = 1, limit = 10 } = query;
    const product = await this.dataSource.manager.findOne(Product, {
      where: { id: productId },
      select: { id: true, ratingAverage: true, reviewCount: true },
    });
    if (!product) apiNotFound('Không tìm thấy sản phẩm');

    const [[rows, total], stars, mine] = await Promise.all([
      this.baseQuery()
        .where('review.productId = :productId', { productId })
        .offset((page - 1) * limit)
        .limit(limit)
        .getManyAndCount(),
      this.reviewRepository
        .createQueryBuilder('review')
        .select('review.rating', 'rating')
        .addSelect('COUNT(*)::int', 'count')
        .where('review.productId = :productId', { productId })
        .groupBy('review.rating')
        .getRawMany<{ rating: number; count: number }>(),
      viewer
        ? this.baseQuery()
            .where('review.productId = :productId', { productId })
            .andWhere('review.userId = :userId', { userId: viewer.id })
            .getOne()
        : null,
    ]);

    const summary: ReviewSummary = {
      average: product.ratingAverage,
      count: product.reviewCount,
      breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    };
    for (const { rating, count } of stars) summary.breakdown[rating] = count;

    return {
      reviews: rows.map((review) => this.toView(review)),
      summary,
      myReview: mine ? this.toView(mine) : null,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async page(query: ReviewPageQueryDto) {
    const { page = 1, limit = 10, productId } = query;
    const queryBuilder = this.baseQuery()
      .leftJoin('review.product', 'product')
      .addSelect(['product.id', 'product.name']);
    if (productId) {
      queryBuilder.where('review.productId = :productId', { productId });
    }
    const [rows, total] = await queryBuilder
      .offset((page - 1) * limit)
      .limit(limit)
      .getManyAndCount();

    return {
      reviews: rows.map(
        (review): AdminReviewView => ({
          ...this.toView(review),
          productName: review.product?.name ?? '',
          userId: review.userId,
          authorEmail: review.user?.email ?? '',
          orderId: review.orderId,
        }),
      ),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // --- writes ---

  async create(user: User, dto: CreateReviewDto): Promise<ReviewView> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    const id = await this.dataSource.transaction(async (manager) => {
      // The lock makes concurrent reviews of one product take turns, so the
      // rating is never computed from only some of them.
      const product = await this.lockProduct(manager, dto.productId);
      if (!product?.isActive) apiNotFound('Không tìm thấy sản phẩm');
      const existing = await manager.exists(Review, {
        where: { userId, productId: dto.productId },
      });
      if (existing) apiConflict('Bạn đã đánh giá sản phẩm này rồi');

      const orderId = await this.deliveredOrderId(
        manager,
        userId,
        dto.productId,
        dto.orderId,
      );
      if (dto.orderId && !orderId) {
        apiBadRequest(
          'Đơn hàng không hợp lệ: cần là đơn đã giao của bạn và có sản phẩm này',
        );
      }
      const review = await manager.save(
        manager.create(Review, {
          userId,
          productId: dto.productId,
          orderId,
          rating: dto.rating,
          comment: dto.comment ?? null,
        }),
      );
      await this.syncRating(manager, dto.productId);
      return review.id;
    });
    return this.afterWrite(id);
  }

  /** Only the author may change what the review says. */
  async update(
    user: User,
    id: string,
    dto: UpdateReviewDto,
  ): Promise<ReviewView> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    const { productId } = await this.getReview(id);
    await this.dataSource.transaction(async (manager) => {
      await this.lockProduct(manager, productId);
      const review = await manager.findOne(Review, { where: { id } });
      if (!review) apiNotFound('Không tìm thấy đánh giá');
      if (review.userId !== userId) {
        throw new ForbiddenException('Bạn chỉ sửa được đánh giá của mình');
      }
      if (dto.rating !== undefined && dto.rating !== null) {
        review.rating = dto.rating;
      }
      if (dto.comment !== undefined) review.comment = dto.comment;
      // The order may have been delivered after the review was written.
      review.orderId ??= await this.deliveredOrderId(
        manager,
        userId,
        productId,
      );
      await manager.save(review);
      await this.syncRating(manager, productId);
    });
    return this.afterWrite(id);
  }

  /** Soft delete, by the author or an admin. The author may write a new one. */
  async remove(user: User, id: string): Promise<{ success: true }> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    const review = await this.getReview(id);
    if (review.userId !== userId && !isAdmin(user)) {
      throw new ForbiddenException('Bạn chỉ xóa được đánh giá của mình');
    }
    await this.dataSource.transaction(async (manager) => {
      await this.lockProduct(manager, review.productId);
      await manager.softDelete(Review, { id });
      await this.syncRating(manager, review.productId);
    });
    await this.cache.invalidate(CATALOG_CACHE);
    return { success: true };
  }

  // --- helpers ---

  private baseQuery() {
    return this.reviewRepository
      .createQueryBuilder('review')
      .leftJoin('review.user', 'user')
      .addSelect(['user.id', 'user.name', 'user.email'])
      .orderBy('review.createdAt', 'DESC')
      .addOrderBy('review.id', 'DESC');
  }

  private async getReview(id: string): Promise<Review> {
    const review = await this.reviewRepository.findOne({ where: { id } });
    if (!review) apiNotFound('Không tìm thấy đánh giá');
    return review;
  }

  /** Product lists and pages show the rating, so their cache goes too. */
  private async afterWrite(id: string): Promise<ReviewView> {
    await this.cache.invalidate(CATALOG_CACHE);
    const review = await this.baseQuery()
      .where('review.id = :id', { id })
      .getOne();
    if (!review) apiNotFound('Không tìm thấy đánh giá');
    return this.toView(review);
  }

  private lockProduct(manager: EntityManager, id: string) {
    return manager
      .createQueryBuilder(Product, 'product')
      .setLock('pessimistic_write')
      .where('product.id = :id', { id })
      .getOne();
  }

  /** The user's newest delivered order with this product (or the given one). */
  private async deliveredOrderId(
    manager: EntityManager,
    userId: string,
    productId: string,
    orderId?: string,
  ): Promise<string | null> {
    const queryBuilder = manager
      .createQueryBuilder(OrderItem, 'item')
      .innerJoin('item.order', 'purchase')
      .select('item.orderId', 'orderId')
      .where('item.productId = :productId', { productId })
      .andWhere('purchase.userId = :userId', { userId })
      .andWhere('purchase.status = :status', { status: OrderStatus.DELIVERED })
      .orderBy('purchase.createdAt', 'DESC')
      .limit(1);
    if (orderId) queryBuilder.andWhere('purchase.id = :orderId', { orderId });
    const row = await queryBuilder.getRawOne<{ orderId: string }>();
    return row?.orderId ?? null;
  }

  private async syncRating(manager: EntityManager, productId: string) {
    await manager.query(
      `UPDATE "product" SET ("rating_average", "review_count") = (
         SELECT COALESCE(ROUND(AVG("rating"), 2), 0), COUNT(*)
         FROM "review" WHERE "product_id" = $1 AND "deleted_at" IS NULL
       ) WHERE "id" = $1`,
      [productId],
    );
  }

  private toView(review: Review): ReviewView {
    return {
      id: review.id,
      productId: review.productId,
      rating: review.rating,
      comment: review.comment,
      authorName: review.user?.name || 'Khách hàng',
      isVerified: review.orderId !== null,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    };
  }
}
