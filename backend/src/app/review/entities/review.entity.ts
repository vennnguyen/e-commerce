import { Order } from 'src/app/order/entities/order.entity';
import { Product } from 'src/app/product/entities/product.entity';
import { User } from 'src/app/user/entities/user.entity';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import {
  Check,
  Column,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from 'typeorm';

/**
 * One live review per user and product. `product.ratingAverage` and
 * `product.reviewCount` are derived from these rows by `ReviewService`.
 */
@Entity()
@Index('uq_review_user_product', ['userId', 'productId'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Index('idx_review_product_created', ['productId', 'createdAt'])
@Check('chk_review_rating', '"rating" BETWEEN 1 AND 5')
export class Review extends BaseUuidEntity {
  @Column({ type: 'uuid' })
  productId: string;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  /** A delivered order of this user with this product: the review is verified. */
  @Column({ type: 'uuid', nullable: true })
  orderId: string | null;

  @ManyToOne(() => Order, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'order_id' })
  order: Order | null;

  @Column({ type: 'smallint' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
