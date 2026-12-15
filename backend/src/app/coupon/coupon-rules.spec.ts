import { couponDiscount, evaluateCoupon } from './coupon-rules';
import { Coupon, CouponDiscountType } from './entities/coupon.entity';

const NOW = new Date('2026-06-15T00:00:00.000Z');

const makeCoupon = (overrides: Partial<Coupon> = {}): Coupon =>
  Object.assign(new Coupon(), {
    id: 'c1',
    code: 'SALE10',
    description: null,
    discountType: CouponDiscountType.PERCENTAGE,
    discountValue: 10,
    minOrderAmount: 0,
    maxDiscountAmount: null,
    usageLimit: null,
    usageLimitPerUser: null,
    usedCount: 0,
    validFrom: new Date('2026-01-01T00:00:00.000Z'),
    validUntil: new Date('2026-12-31T23:59:59.000Z'),
    isActive: true,
    deletedAt: null,
    ...overrides,
  });

const evaluate = (
  coupon: Coupon | null,
  subtotal: number | null,
  userUsage = 0,
) => evaluateCoupon(coupon, { subtotal, userUsage, now: NOW });

describe('couponDiscount', () => {
  it('takes a percentage of the subtotal', () => {
    expect(couponDiscount(makeCoupon(), 1_000_000)).toBe(100_000);
  });

  it('caps a percentage at maxDiscountAmount', () => {
    expect(
      couponDiscount(makeCoupon({ maxDiscountAmount: 50_000 }), 1_000_000),
    ).toBe(50_000);
  });

  it('never discounts more than the subtotal', () => {
    const fixed = makeCoupon({
      discountType: CouponDiscountType.FIXED_AMOUNT,
      discountValue: 200_000,
    });
    expect(couponDiscount(fixed, 150_000)).toBe(150_000);
    expect(couponDiscount(fixed, 1_000_000)).toBe(200_000);
  });

  it('rounds to 2 decimals', () => {
    expect(couponDiscount(makeCoupon({ discountValue: 33.33 }), 100.01)).toBe(
      33.33,
    );
  });
});

describe('evaluateCoupon', () => {
  it('accepts a valid coupon and reports the discount', () => {
    expect(evaluate(makeCoupon(), 500_000)).toEqual({
      valid: true,
      discountAmount: 50_000,
      message: expect.stringContaining('50.000đ'),
    });
  });

  it('checks eligibility only when no subtotal is given', () => {
    const result = evaluate(makeCoupon({ minOrderAmount: 1_000_000 }), null);
    expect(result.valid).toBe(true);
    expect(result.discountAmount).toBeNull();
  });

  it.each([
    ['missing', null, 'không tồn tại'],
    ['deleted', makeCoupon({ deletedAt: NOW }), 'không tồn tại'],
    ['inactive', makeCoupon({ isActive: false }), 'ngừng áp dụng'],
    [
      'not started',
      makeCoupon({ validFrom: new Date('2026-07-01T00:00:00.000Z') }),
      'chưa đến',
    ],
    [
      'expired',
      makeCoupon({ validUntil: new Date('2026-06-14T23:59:59.000Z') }),
      'hết hạn',
    ],
    [
      'used up',
      makeCoupon({ usageLimit: 5, usedCount: 5 }),
      'hết lượt sử dụng',
    ],
  ])('rejects a %s coupon', (_name, coupon, message) => {
    const result = evaluate(coupon, 500_000);
    expect(result.valid).toBe(false);
    expect(result.discountAmount).toBeNull();
    expect(result.message).toContain(message);
  });

  it('enforces the per-user limit', () => {
    const coupon = makeCoupon({ usageLimitPerUser: 1 });
    expect(evaluate(coupon, 500_000, 0).valid).toBe(true);
    expect(evaluate(coupon, 500_000, 1).message).toContain('dùng hết lượt');
  });

  it('enforces the minimum order amount and says how much is missing', () => {
    const result = evaluate(makeCoupon({ minOrderAmount: 500_000 }), 400_000);
    expect(result.valid).toBe(false);
    expect(result.message).toContain('500.000đ');
    expect(result.message).toContain('100.000đ');
    expect(
      evaluate(makeCoupon({ minOrderAmount: 500_000 }), 500_000).valid,
    ).toBe(true);
  });
});
