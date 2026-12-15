import { Coupon } from 'src/app/coupon/entities/coupon.entity';
import { User } from 'src/app/user/entities/user.entity';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import { decimalColumn } from 'src/shared/utils/decimal-column.transformer';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import {
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
} from '../order.constants';
import { OrderItem } from './order-item.entity';

/**
 * A placed order. Prices, the coupon and the shipping address are copied in
 * when the order is placed, so later catalog or address edits do not change
 * it. `orders`, not `order`, because ORDER is an SQL keyword.
 */
@Entity('orders')
@Index('idx_orders_user_created', ['userId', 'createdAt'])
@Index('idx_orders_expiry', ['expiresAt'], {
  where: `"status" = 'pending' AND "expires_at" IS NOT NULL`,
})
export class Order extends BaseUuidEntity {
  /** Human-readable, e.g. DH261215000042. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 20 })
  orderNumber: string;

  /** Null only if the account was deleted; the order is kept. */
  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User | null;

  @Index()
  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;

  @Index()
  @Column({
    type: 'enum',
    enum: OrderPaymentStatus,
    default: OrderPaymentStatus.UNPAID,
  })
  paymentStatus: OrderPaymentStatus;

  /** Chosen with `POST /payments`; null until then. */
  @Column({ type: 'enum', enum: PaymentMethod, nullable: true })
  paymentMethod: PaymentMethod | null;

  @OneToMany(() => OrderItem, (item) => item.order)
  items: OrderItem[];

  @Column(decimalColumn)
  subtotal: number;

  @Column({ ...decimalColumn, default: 0 })
  discountAmount: number;

  @Column({ ...decimalColumn, default: 0 })
  shippingFee: number;

  /** subtotal - discountAmount + shippingFee. */
  @Column(decimalColumn)
  totalAmount: number;

  @Column({ type: 'uuid', nullable: true })
  couponId: string | null;

  @ManyToOne(() => Coupon, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'coupon_id' })
  coupon: Coupon | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  couponCode: string | null;

  // --- recipient and shipping address, copied from the address book ---

  @Column({ type: 'varchar', length: 100 })
  customerName: string;

  @Column({ type: 'varchar', length: 20 })
  customerPhone: string;

  @Column({ type: 'text', nullable: true })
  customerEmail: string | null;

  /** One line: street, ward, (district,) province. */
  @Column({ type: 'varchar', length: 500 })
  shippingAddress: string;

  @Column({ type: 'varchar', length: 2, nullable: true })
  shippingProvinceCode: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  shippingWardCode: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  customerNote: string | null;

  /**
   * A pending order that is not paid (or switched to COD) by then is
   * cancelled and its stock released. Null once that no longer applies.
   */
  @Column({ type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  shippedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  cancelReason: string | null;
}
