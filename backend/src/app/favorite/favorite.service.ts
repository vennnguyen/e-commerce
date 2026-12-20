import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Product } from 'src/app/product/entities/product.entity';
import {
  ProductSearchService,
  type SearchResult,
} from 'src/app/product/product-search.service';
import type { User } from 'src/app/user/entities/user.entity';
import { apiNotFound } from 'src/shared/helpers/api-i18n';
import { requireRegistered } from 'src/shared/helpers/require-registered';
import { Repository } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { FavoriteQueryDto } from './dto/favorite.dto';
import { Favorite } from './entities/favorite.entity';

const GUEST_MESSAGE = 'Vui lòng đăng nhập để lưu sản phẩm yêu thích';

@Injectable()
export class FavoriteService {
  constructor(
    @InjectRepository(Favorite)
    private readonly favoriteRepository: Repository<Favorite>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly productSearch: ProductSearchService,
  ) {}

  /** Same shape as the catalog listing; hidden products are left out. */
  async list(user: User, query: FavoriteQueryDto): Promise<SearchResult> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    return this.productSearch.getFavorites(
      userId,
      query.page,
      query.limit,
      query.locale,
    );
  }

  /** The same products as `list`, so a count of them matches it. */
  async ids(user: User): Promise<string[]> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    const rows = await this.favoriteRepository.find({
      where: { userId, product: { isActive: true } },
      select: { id: true, productId: true },
      order: { createdAt: 'DESC' },
    });
    return rows.map((row) => row.productId);
  }

  /** Saving a product twice is fine: it stays saved once. */
  async add(user: User, productId: string): Promise<{ productId: string }> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    const exists = await this.productRepository.exists({
      where: { id: productId, isActive: true },
    });
    if (!exists) apiNotFound('Không tìm thấy sản phẩm');

    await this.favoriteRepository
      .createQueryBuilder()
      .insert()
      .values({ id: uuidv7(), userId, productId })
      .orIgnore()
      .execute();
    return { productId };
  }

  async remove(user: User, productId: string): Promise<{ success: true }> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    await this.favoriteRepository.delete({ userId, productId });
    return { success: true };
  }
}
