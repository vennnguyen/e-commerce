import { Cart } from 'src/app/cart/entities/cart.entity';
import { ProductVariant } from 'src/app/product/entities/product-variant.entity';
import { Product } from 'src/app/product/entities/product.entity';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

/**
 * One line per product (or per variant of a product with variants). Prices are
 * not stored: the cart always shows the current price.
 */
@Index('uq_cart_item_product', ['cartId', 'productId'], {
  unique: true,
  where: '"variant_id" IS NULL',
})
@Index('uq_cart_item_variant', ['cartId', 'variantId'], {
  unique: true,
  where: '"variant_id" IS NOT NULL',
})
@Entity()
export class CartItem extends BaseUuidEntity {
  @Index()
  @Column({ type: 'uuid' })
  cartId: string;

  @Index()
  @Column({ type: 'uuid' })
  productId: string;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  variantId: string | null;

  @Column({ type: 'int' })
  quantity: number;

  @ManyToOne(() => Cart, (cart) => cart.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cart_id' })
  cart: Cart;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @ManyToOne(() => ProductVariant, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant | null;
}
