import axiosInstance from "@/lib/api/axios";
import type { Coupon, CouponValidation } from "@/types/api.type";

export const couponService = {
  /** Active, currently valid coupons with redemptions left, newest first. */
  async featured(limit = 6): Promise<Coupon[]> {
    const { data } = await axiosInstance.get<Coupon[]>("/coupons/featured", {
      params: { limit },
    });
    return data;
  },

  /** Without `subtotal`, only checks that the code can be used. */
  async validate(code: string, subtotal?: number): Promise<CouponValidation> {
    const { data } = await axiosInstance.post<CouponValidation>(
      "/coupons/validate",
      { code, subtotal },
    );
    return data;
  },
};
