import axiosInstance from "@/lib/api/axios";
import type {
  AdminCoupon,
  AdminCouponInput,
  AdminCouponPage,
  AdminCouponQuery,
} from "@/types/api.type";

export const adminCouponService = {
  async page(query: AdminCouponQuery): Promise<AdminCouponPage> {
    const { data } = await axiosInstance.get<AdminCouponPage>("/coupons/page", {
      params: query,
    });
    return data;
  },

  async create(input: AdminCouponInput): Promise<AdminCoupon> {
    const { data } = await axiosInstance.post<AdminCoupon>("/coupons", input);
    return data;
  },

  async update(id: string, input: AdminCouponInput): Promise<AdminCoupon> {
    const { data } = await axiosInstance.put<AdminCoupon>(`/coupons/${id}`, input);
    return data;
  },

  /** Soft delete: placed orders keep the code they used. */
  async remove(id: string): Promise<void> {
    await axiosInstance.delete(`/coupons/${id}`);
  },
};
