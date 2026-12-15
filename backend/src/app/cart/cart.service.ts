import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import {
  AddCartItemDto,
  MAX_CART_ITEM_QUANTITY,
  MergeCartDto,
  UpdateCartItemDto,
} from 'src/app/cart/dto/cart-item.dto';
import { CartItem } from 'src/app/cart/entities/cart-item.entity';
import { Cart } from 'src/app/cart/entities/cart.entity';
import { CouponService } from 'src/app/coupon/coupon.service';
import { ApplyCouponDto } from 'src/app/coupon/dto/coupon-query.dto';
import { CouponDiscountType } from 'src/app/coupon/entities/coupon.entity';
import { ShippingService } from 'src/app/shipping/shipping.service';
import { ProductVariant } from 'src/app/product/entities/product-variant.entity';
import { Product } from 'src/app/product/entities/product.entity';
import { ProductImage } from 'src/app/product-image/entities/product-image.entity';
import { StorageService } from 'src/app/storage/storage.service';
import { User } from 'src/app/user/entities/user.entity';
import { apiBadRequest, apiNotFound } from 'src/shared/helpers/api-i18n';
import { resolveVariantUnitPrice } from 'src/shared/utils/product.-price.util';
import { DataSource, EntityManager, In, IsNull, Repository } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

/**
 * - `available`: can be bought as is.
 * - `insufficient_stock`: fewer in stock than the quantity in the cart.
 * - `out_of_stock`: nothing left.
 * - `unavailable`: product or variant deleted, deactivated or no longer valid.
 * Only `available` lines count towards `subtotal`.
 */
export type CartItemStatus =
  | 'available'
  | 'insufficient_stock'
  | 'out_of_stock'
  | 'unavailable';

export interface CartItemView {
  id: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  name: string;
  slug: string;
  sku: string;
  variantName: string | null;
  options: Array<{ name: string; value: string }>;
  imageUrl: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  lineTotal: number;
  stockQuantity: number;
  status: CartItemStatus;
}

export interface CartCouponView {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  /** False when the coupon no longer applies (expired, below minimum, ...). */
  valid: boolean;
  message: string;
}

export interface CartView {
  id: string;
  items: CartItemView[];
  totalItems: number;
  totalQuantity: number;
  /** Sum of `available` lines only. */
  subtotal: number;
  coupon: CartCouponView | null;
  /** 0 when there is no coupon or it does not apply. */
  discountAmount: number;
  /** Estimated shipping; 0 for an empty cart or above the free threshold. */
  shippingFee: number;
  /** subtotal - discountAmount + shippingFee. */
  total: number;
  hasUnavailableItems: boolean;
}

interface Purchasable {
  product: Product;
  variant: ProductVariant | null;
  stock: number;
}

const roundMoney = (value: number) => Math.round(value * 100) / 100;
const lineKey = (productId: string, variantId: string | null) =>
  `${productId}:${variantId ?? ''}`;

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly itemRepository: Repository<CartItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductVariant)
    private readonly variantRepository: Repository<ProductVariant>,
    @InjectRepository(ProductImage)
    private readonly imageRepository: Repository<ProductImage>,
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly couponService: CouponService,
    private readonly shipping: ShippingService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(CartService.name);
  }

  async getCart(userId: string): Promise<CartView> {
    const cart = await this.ensureCart(this.dataSource.manager, userId);
    return this.buildView(cart.id);
  }

  async addItem(userId: string, dto: AddCartItemDto): Promise<CartView> {
    const target = await this.resolvePurchasable(
      dto.productId,
      dto.variantId ?? null,
    );

    const cartId = await this.dataSource.transaction(async (manager) => {
      const cart = await this.lockCart(manager, userId);
      const existing = await manager.findOne(CartItem, {
        where: {
          cartId: cart.id,
          productId: target.product.id,
          variantId: target.variant ? target.variant.id : IsNull(),
        },
      });
      const inCart = existing?.quantity ?? 0;
      const quantity = inCart + dto.quantity;
      this.assertQuantity(quantity, target.stock, inCart);

      if (existing) {
        await manager.update(CartItem, { id: existing.id }, { quantity });
      } else {
        await manager.save(
          manager.create(CartItem, {
            cartId: cart.id,
            productId: target.product.id,
            variantId: target.variant?.id ?? null,
            quantity,
          }),
        );
      }
      return cart.id;
    });

    return this.buildView(cartId);
  }

  async updateItem(
    userId: string,
    itemId: string,
    dto: UpdateCartItemDto,
  ): Promise<CartView> {
    const item = await this.findOwnedItem(userId, itemId);
    const target = await this.resolvePurchasable(
      item.productId,
      item.variantId,
    );
    this.assertQuantity(dto.quantity, target.stock, 0);
    await this.itemRepository.update(
      { id: item.id },
      { quantity: dto.quantity },
    );
    return this.buildView(item.cartId);
  }

  async removeItem(userId: string, itemId: string): Promise<CartView> {
    const item = await this.findOwnedItem(userId, itemId);
    await this.itemRepository.delete({ id: item.id });
    return this.buildView(item.cartId);
  }

  /** Rejects a code that does not apply to the cart as it is now. */
  async applyCoupon(userId: string, dto: ApplyCouponDto): Promise<CartView> {
    const cart = await this.ensureCart(this.dataSource.manager, userId);
    const view = await this.buildView(cart.id);
    if (!view.items.some((item) => item.status === 'available')) {
      apiBadRequest('Giỏ hàng chưa có sản phẩm để áp dụng mã giảm giá');
    }
    const coupon = await this.couponService.findByCode(dto.code);
    const evaluation = await this.couponService.evaluate(
      coupon,
      userId,
      view.subtotal,
    );
    if (!coupon || !evaluation.valid) apiBadRequest(evaluation.message);

    await this.cartRepository.update({ id: cart.id }, { couponId: coupon.id });
    return this.buildView(cart.id);
  }

  async removeCoupon(userId: string): Promise<CartView> {
    const cart = await this.ensureCart(this.dataSource.manager, userId);
    await this.cartRepository.update({ id: cart.id }, { couponId: null });
    return this.buildView(cart.id);
  }

  /**
   * Moves a guest's cart into the account they just signed up or signed in
   * with. Same lines add up (capped by stock and the per-line maximum); the
   * guest cart is deleted. Safe to call twice: the second call finds no cart.
   */
  async mergeAnonymousCart(
    dto: MergeCartDto,
  ): Promise<{ mergedItems: number; cartId: string | null }> {
    if (dto.anonymousUserId === dto.userId) {
      apiBadRequest('Hai tài khoản cần gộp giỏ hàng phải khác nhau');
    }

    const result = await this.dataSource.transaction(async (manager) => {
      const guestCart = await manager.findOne(Cart, {
        where: { userId: dto.anonymousUserId },
        relations: { items: true },
      });
      if (!guestCart) return { mergedItems: 0, cartId: null };
      if (!guestCart.items.length) {
        await manager.delete(Cart, { id: guestCart.id });
        return { mergedItems: 0, cartId: null };
      }

      const user = await manager.findOne(User, {
        where: { id: dto.userId },
        select: { id: true },
      });
      if (!user) apiNotFound('Không tìm thấy tài khoản cần gộp giỏ hàng');

      const cart = await this.lockCart(manager, dto.userId);
      const ownItems = await manager.find(CartItem, {
        where: { cartId: cart.id },
      });
      const ownByLine = new Map(
        ownItems.map((item) => [lineKey(item.productId, item.variantId), item]),
      );
      const stocks = await this.loadStocks(manager, guestCart.items);

      for (const item of guestCart.items) {
        const key = lineKey(item.productId, item.variantId);
        const existing = ownByLine.get(key);
        const quantity = this.mergedQuantity(
          (existing?.quantity ?? 0) + item.quantity,
          stocks.get(key) ?? 0,
        );
        if (existing) {
          await manager.update(CartItem, { id: existing.id }, { quantity });
        } else {
          await manager.update(
            CartItem,
            { id: item.id },
            { cartId: cart.id, quantity },
          );
        }
      }

      // Keep the account's own coupon; otherwise take the guest's.
      if (!cart.couponId && guestCart.couponId) {
        await manager.update(
          Cart,
          { id: cart.id },
          { couponId: guestCart.couponId },
        );
      }

      await manager.delete(Cart, { id: guestCart.id });
      return { mergedItems: guestCart.items.length, cartId: cart.id };
    });

    this.logger.info({
      msg: 'cart.merge',
      anonymousUserId: dto.anonymousUserId,
      userId: dto.userId,
      mergedItems: result.mergedItems,
    });
    return result;
  }

  private async ensureCart(
    manager: EntityManager,
    userId: string,
  ): Promise<Cart> {
    const existing = await manager.findOne(Cart, { where: { userId } });
    if (existing) return existing;
    // Two first requests can race: the unique user_id lets one insert win.
    await manager
      .createQueryBuilder()
      .insert()
      .into(Cart)
      .values({ id: uuidv7(), userId })
      .orIgnore()
      .execute();
    return manager.findOneOrFail(Cart, { where: { userId } });
  }

  /** Serializes concurrent writes to one cart (e.g. double-clicked "add"). */
  private async lockCart(manager: EntityManager, userId: string) {
    const cart = await this.ensureCart(manager, userId);
    return manager
      .createQueryBuilder(Cart, 'cart')
      .setLock('pessimistic_write')
      .where('cart.id = :id', { id: cart.id })
      .getOneOrFail();
  }

  private async findOwnedItem(userId: string, itemId: string) {
    const item = await this.itemRepository.findOne({
      where: { id: itemId, cart: { userId } },
    });
    if (!item) apiNotFound('Không tìm thấy sản phẩm trong giỏ hàng');
    return item;
  }

  private async resolvePurchasable(
    productId: string,
    variantId: string | null,
  ): Promise<Purchasable> {
    const product = await this.productRepository.findOne({
      where: { id: productId },
    });
    if (!product) apiNotFound('Không tìm thấy sản phẩm');
    if (!product.isActive) apiBadRequest('Sản phẩm đã ngừng kinh doanh');

    if (!product.hasVariants) {
      if (variantId) apiBadRequest('Sản phẩm này không có phiên bản để chọn');
      return { product, variant: null, stock: product.stockQuantity };
    }

    if (!variantId) apiBadRequest('Vui lòng chọn phiên bản sản phẩm');
    const variant = await this.variantRepository.findOne({
      where: { id: variantId, productId },
    });
    if (!variant) apiBadRequest('Phiên bản không thuộc sản phẩm này');
    if (!variant.isActive) apiBadRequest('Phiên bản này đã ngừng bán');
    return { product, variant, stock: variant.stockQuantity };
  }

  private assertQuantity(quantity: number, stock: number, inCart: number) {
    if (quantity > MAX_CART_ITEM_QUANTITY) {
      apiBadRequest(
        `Tối đa ${MAX_CART_ITEM_QUANTITY} sản phẩm cho mỗi dòng hàng`,
      );
    }
    if (stock <= 0) apiBadRequest('Sản phẩm đã hết hàng');
    if (quantity > stock) {
      apiBadRequest(
        inCart > 0
          ? `Chỉ còn ${stock} sản phẩm trong kho (giỏ hàng đã có ${inCart})`
          : `Chỉ còn ${stock} sản phẩm trong kho`,
      );
    }
  }

  /** Merged lines keep at least 1; the cart view flags them if out of stock. */
  private mergedQuantity(total: number, stock: number): number {
    const cap =
      stock > 0
        ? Math.min(stock, MAX_CART_ITEM_QUANTITY)
        : MAX_CART_ITEM_QUANTITY;
    return Math.max(1, Math.min(total, cap));
  }

  private async loadStocks(manager: EntityManager, items: CartItem[]) {
    const productIds = [...new Set(items.map((item) => item.productId))];
    const variantIds = items
      .map((item) => item.variantId)
      .filter((id): id is string => Boolean(id));
    const [products, variants] = await Promise.all([
      manager.find(Product, {
        where: { id: In(productIds) },
        withDeleted: true,
      }),
      variantIds.length
        ? manager.find(ProductVariant, { where: { id: In(variantIds) } })
        : Promise.resolve([] as ProductVariant[]),
    ]);
    const productStock = new Map(products.map((p) => [p.id, p.stockQuantity]));
    const variantStock = new Map(variants.map((v) => [v.id, v.stockQuantity]));

    return new Map(
      items.map((item) => [
        lineKey(item.productId, item.variantId),
        item.variantId
          ? variantStock.get(item.variantId) ?? 0
          : productStock.get(item.productId) ?? 0,
      ]),
    );
  }

  private async buildView(cartId: string): Promise<CartView> {
    const cart = await this.cartRepository.findOne({
      where: { id: cartId },
      relations: {
        items: {
          product: true,
          variant: { optionValues: { optionValue: { option: true } } },
        },
      },
      order: { items: { createdAt: 'ASC', id: 'ASC' } },
      // Keep lines whose product was soft-deleted, to show them as unavailable.
      withDeleted: true,
    });
    if (!cart) apiNotFound('Không tìm thấy giỏ hàng');

    const productIds = [...new Set(cart.items.map((item) => item.productId))];
    const images = productIds.length
      ? await this.imageRepository.find({
          where: { productId: In(productIds), isPrimary: true },
        })
      : [];
    const imageKeyByProduct = new Map(
      images.map((image) => [image.productId, image.imageKey]),
    );

    const items = cart.items.map((item) =>
      this.toItemView(item, imageKeyByProduct.get(item.productId)),
    );
    const purchasable = items.filter((item) => item.status === 'available');
    const subtotal = roundMoney(
      purchasable.reduce((sum, item) => sum + item.lineTotal, 0),
    );
    const { coupon, discountAmount } = await this.couponView(cart, subtotal);
    const shippingFee = this.shipping.fee(
      subtotal - discountAmount,
      purchasable.length > 0,
    );

    return {
      id: cart.id,
      items,
      totalItems: items.length,
      totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal,
      coupon,
      discountAmount,
      shippingFee,
      total: roundMoney(subtotal - discountAmount + shippingFee),
      hasUnavailableItems: purchasable.length !== items.length,
    };
  }

  private async couponView(
    cart: Cart,
    subtotal: number,
  ): Promise<{ coupon: CartCouponView | null; discountAmount: number }> {
    if (!cart.couponId) return { coupon: null, discountAmount: 0 };
    const coupon = await this.couponService.findById(cart.couponId);
    if (!coupon) return { coupon: null, discountAmount: 0 };
    const evaluation = await this.couponService.evaluate(
      coupon,
      cart.userId,
      subtotal,
    );
    return {
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        valid: evaluation.valid,
        message: evaluation.message,
      },
      discountAmount: evaluation.valid ? evaluation.discountAmount ?? 0 : 0,
    };
  }

  private toItemView(item: CartItem, primaryImageKey?: string): CartItemView {
    const { product, variant } = item;
    const unitPrice = roundMoney(resolveVariantUnitPrice(product, variant));
    const stockQuantity = variant
      ? variant.stockQuantity
      : product.stockQuantity;
    const options = (variant?.optionValues ?? [])
      .filter((link) => link.optionValue?.option)
      .sort(
        (a, b) =>
          a.optionValue.option.displayOrder - b.optionValue.option.displayOrder,
      )
      .map((link) => ({
        name: link.optionValue.option.name,
        value: link.optionValue.label || link.optionValue.value,
      }));

    return {
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      name: product.name,
      slug: product.slug,
      sku: variant?.sku ?? product.sku,
      variantName: options.length
        ? options.map((option) => option.value).join(' / ')
        : null,
      options,
      imageUrl: this.storage.publicUrl(variant?.imageUrl || primaryImageKey),
      unitPrice,
      compareAtPrice: variant?.compareAtPrice ?? product.compareAtPrice ?? null,
      lineTotal: roundMoney(unitPrice * item.quantity),
      stockQuantity,
      status: this.itemStatus(item, stockQuantity),
    };
  }

  private itemStatus(item: CartItem, stock: number): CartItemStatus {
    const { product, variant } = item;
    const invalid =
      Boolean(product.deletedAt) ||
      !product.isActive ||
      (variant ? !variant.isActive : false) ||
      product.hasVariants !== Boolean(variant);
    if (invalid) return 'unavailable';
    if (stock <= 0) return 'out_of_stock';
    if (stock < item.quantity) return 'insufficient_stock';
    return 'available';
  }
}
