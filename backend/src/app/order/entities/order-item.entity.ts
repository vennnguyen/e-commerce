import { ProductVariant } from 'src/app/product/entities/product-variant.entity';
import { Product } from 'src/app/product/entities/product.entity';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import { decimalColumn } from 'src/shared/utils/decimal-column.transformer';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { Order } from './order.entity';

/** A line of an order, with the product as it was when ordered. */
@Entity()
export class OrderItem extends BaseUuidEntity {
  @Index()
  @Column({ type: 'uuid' })
  orderId: string;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  /** Null if the product was later hard-deleted; the snapshot remains. */
  @Index()
  @Column({ type: 'uuid', nullable: true })
  productId: string | null;

  @ManyToOne(() => Product, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'product_id' })
  product: Product | null;

  @Column({ type: 'uuid', nullable: true })
  variantId: string | null;

  @ManyToOne(() => ProductVariant, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant | null;

  @Column({ type: 'varchar', length: 255 })
  productName: string;

  /** e.g. "256GB / Đen"; null for products without variants. */
  @Column({ type: 'varchar', length: 255, nullable: true })
  variantName: string | null;

  @Column({ type: 'varchar', length: 255 })
  sku: string;

  /** Storage object key; the URL is built when the order is read. */
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageKey: string | null;

  @Column(decimalColumn)
  unitPrice: number;

  @Column({ type: 'int' })
  quantity: number;

  @Column(decimalColumn)
  lineTotal: number;
}
