import { Order } from 'src/app/order/entities/order.entity';
import { PaymentMethod } from 'src/app/order/order.constants';
import { User } from 'src/app/user/entities/user.entity';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import { decimalColumn } from 'src/shared/utils/decimal-column.transformer';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

// Literal values keep Swagger metadata independent of source-file paths.
export const PaymentStatus = {
  /** COD awaiting collection, or a PayOS link awaiting payment. */
  PENDING: 'pending',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
  REFUNDED: 'refunded',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

/**
 * One payment attempt for an order. Choosing a method again replaces the
 * pending attempt, so an order has at most one `pending` payment.
 */
@Entity()
@Index('idx_payment_order_created', ['orderId', 'createdAt'])
export class Payment extends BaseUuidEntity {
  @Column({ type: 'uuid' })
  orderId: string;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User | null;

  @Column({ type: 'enum', enum: PaymentMethod })
  paymentMethod: PaymentMethod;

  @Index()
  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Column(decimalColumn)
  amount: number;

  /** payOS `orderCode`: a number unique per link, from `payos_order_code_seq`. */
  @Index({ unique: true, where: '"payos_order_code" IS NOT NULL' })
  @Column({
    type: 'bigint',
    nullable: true,
    transformer: {
      to: (value?: number | null) => value,
      from: (value?: string | null) => (value == null ? null : Number(value)),
    },
  })
  payosOrderCode: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  paymentLinkId: string | null;

  @Column({ type: 'text', nullable: true })
  checkoutUrl: string | null;

  /** VietQR payload, for rendering the QR code in our own page. */
  @Column({ type: 'text', nullable: true })
  qrCode: string | null;

  /** When the PayOS link stops accepting payment. */
  @Column({ type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  /** Bank reference (PayOS) or a reference entered by an admin. */
  @Column({ type: 'varchar', length: 255, nullable: true })
  transactionId: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  refundedAt: Date | null;

  /** The last verified PayOS webhook payload, kept for reconciliation. */
  @Column({ type: 'jsonb', nullable: true })
  providerData: Record<string, unknown> | null;
}
