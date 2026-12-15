import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import {
  decimalColumn,
  nullableDecimalColumn,
} from 'src/shared/utils/decimal-column.transformer';
import { Column, DeleteDateColumn, Entity, Index } from 'typeorm';

// Literal values keep Swagger metadata independent of source-file paths.
export const CouponDiscountType = {
  PERCENTAGE: 'percentage',
  FIXED_AMOUNT: 'fixed_amount',
} as const;

export type CouponDiscountType =
  (typeof CouponDiscountType)[keyof typeof CouponDiscountType];

/**
 * A discount code. Codes are stored upper-case and are unique among coupons
 * that are not soft-deleted, so a deleted code can be created again.
 */
@Entity()
@Index('uq_coupon_code', ['code'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
export class Coupon extends BaseUuidEntity {
  @Column({ type: 'varchar', length: 50 })
  code: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'enum', enum: CouponDiscountType })
  discountType: CouponDiscountType;

  /** Percent (0–100] for `percentage`, an amount of money for `fixed_amount`. */
  @Column(decimalColumn)
  discountValue: number;

  @Column({ ...decimalColumn, default: 0 })
  minOrderAmount: number;

  /** Cap on the discount; mostly useful with `percentage`. */
  @Column(nullableDecimalColumn)
  maxDiscountAmount: number | null;

  /** Total redemptions allowed; null means unlimited. */
  @Column({ type: 'int', nullable: true })
  usageLimit: number | null;

  /** Redemptions allowed per user; null means unlimited. */
  @Column({ type: 'int', nullable: true })
  usageLimitPerUser: number | null;

  /** Redemptions so far, counted when an order using the coupon is placed. */
  @Column({ type: 'int', default: 0 })
  usedCount: number;

  @Column({ type: 'timestamptz' })
  validFrom: Date;

  @Column({ type: 'timestamptz' })
  validUntil: Date;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
