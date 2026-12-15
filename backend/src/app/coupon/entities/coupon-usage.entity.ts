import { Order } from 'src/app/order/entities/order.entity';
import { User } from 'src/app/user/entities/user.entity';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import { decimalColumn } from 'src/shared/utils/decimal-column.transformer';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { Coupon } from './coupon.entity';

/**
 * One row per order that redeemed a coupon; counts towards
 * `usageLimitPerUser`. Rows are written by checkout and removed when the order
 * is cancelled, so a cancelled order gives the redemption back.
 */
@Entity()
@Index('idx_coupon_usage_coupon_user', ['couponId', 'userId'])
export class CouponUsage extends BaseUuidEntity {
  @Column({ type: 'uuid' })
  couponId: string;

  @ManyToOne(() => Coupon, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coupon_id' })
  coupon: Coupon;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  /** The order that redeemed it; one redemption per order. */
  @Index({ unique: true })
  @Column({ type: 'uuid' })
  orderId: string;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column(decimalColumn)
  discountAmount: number;
}
