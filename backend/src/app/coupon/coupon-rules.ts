import { type Coupon, CouponDiscountType } from './entities/coupon.entity';

export interface CouponEvaluation {
  valid: boolean;
  /** Null when no subtotal was given (only eligibility was checked) or invalid. */
  discountAmount: number | null;
  message: string;
}

const roundMoney = (value: number) => Math.round(value * 100) / 100;

export const formatVnd = (amount: number) =>
  `${amount.toLocaleString('vi-VN')}đ`;

/** The discount for `subtotal`, before any eligibility check. */
export function couponDiscount(
  coupon: Pick<Coupon, 'discountType' | 'discountValue' | 'maxDiscountAmount'>,
  subtotal: number,
): number {
  let discount =
    coupon.discountType === CouponDiscountType.PERCENTAGE
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;
  if (coupon.maxDiscountAmount !== null) {
    discount = Math.min(discount, coupon.maxDiscountAmount);
  }
  return roundMoney(Math.max(0, Math.min(discount, subtotal)));
}

/**
 * Whether `coupon` can be used now by a user who already redeemed it
 * `userUsage` times, and how much it takes off `subtotal`.
 * `subtotal === null` checks everything except the minimum order amount.
 */
export function evaluateCoupon(
  coupon: Coupon | null,
  {
    subtotal,
    userUsage,
    now = new Date(),
  }: { subtotal: number | null; userUsage: number; now?: Date },
): CouponEvaluation {
  const invalid = (message: string): CouponEvaluation => ({
    valid: false,
    discountAmount: null,
    message,
  });

  if (!coupon || coupon.deletedAt) {
    return invalid('Mã giảm giá không tồn tại');
  }
  if (!coupon.isActive) return invalid('Mã giảm giá đã ngừng áp dụng');
  if (now < coupon.validFrom) {
    return invalid('Mã giảm giá chưa đến thời gian áp dụng');
  }
  if (now > coupon.validUntil) return invalid('Mã giảm giá đã hết hạn');
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return invalid('Mã giảm giá đã hết lượt sử dụng');
  }
  if (
    coupon.usageLimitPerUser !== null &&
    userUsage >= coupon.usageLimitPerUser
  ) {
    return invalid('Bạn đã dùng hết lượt của mã giảm giá này');
  }
  if (subtotal === null) {
    return {
      valid: true,
      discountAmount: null,
      message: 'Mã giảm giá có thể sử dụng',
    };
  }
  if (subtotal < coupon.minOrderAmount) {
    return invalid(
      `Đơn hàng tối thiểu ${formatVnd(
        coupon.minOrderAmount,
      )} để dùng mã này (còn thiếu ${formatVnd(
        roundMoney(coupon.minOrderAmount - subtotal),
      )})`,
    );
  }
  const discountAmount = couponDiscount(coupon, subtotal);
  return {
    valid: true,
    discountAmount,
    message: `Áp dụng được: giảm ${formatVnd(discountAmount)}`,
  };
}
