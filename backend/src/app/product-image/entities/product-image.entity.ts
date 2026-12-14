import { Product } from 'src/app/product/entities/product.entity';
import { ProductVariant } from 'src/app/product/entities/product-variant.entity';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

@Entity()
@Index('uq_primary_image_per_product', ['productId'], {
  unique: true,
  where: '"is_primary" = true',
})
export class ProductImage extends BaseUuidEntity {
  @Index()
  @Column({ type: 'uuid' })
  productId: string;

  /** Optional: the variant this image shows (e.g. one colour). */
  @Index()
  @Column({ type: 'uuid', nullable: true })
  variantId: string | null;

  /** Object key in the storage bucket, e.g. `product-<id>/<uuid>.jpg`; never a full URL. */
  @Column({ type: 'text' })
  imageKey: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  altText: string | null;

  @Column({ type: 'int', default: 0 })
  displayOrder: number;

  @Column({ default: true })
  isPrimary: boolean;

  //relations
  @ManyToOne(() => Product, (product) => product.images)
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @ManyToOne(() => ProductVariant, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant | null;
}
