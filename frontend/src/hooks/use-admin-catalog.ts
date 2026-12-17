"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { adminCategoryService } from "@/services/admin-category.service";
import { adminCouponService } from "@/services/admin-coupon.service";
import type {
  AdminCategoryInput,
  AdminCouponInput,
  AdminCouponQuery,
} from "@/types/api.type";

export const ADMIN_CATEGORIES_KEY = ["admin", "categories"] as const;
export const ADMIN_COUPONS_KEY = ["admin", "coupons"] as const;

/** Hidden categories included: the admin may still file products there. */
export const useAdminCategories = () =>
  useQuery({
    queryKey: ADMIN_CATEGORIES_KEY,
    queryFn: () => adminCategoryService.list(),
    staleTime: 30_000,
  });

export const useSaveCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: AdminCategoryInput }) =>
      id ? adminCategoryService.update(id, input) : adminCategoryService.create(input),
    // Product lists show category names too.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
};

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminCategoryService.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_CATEGORIES_KEY }),
  });
};

export const useAdminCoupons = (query: AdminCouponQuery) =>
  useQuery({
    queryKey: [...ADMIN_COUPONS_KEY, query],
    queryFn: () => adminCouponService.page(query),
    placeholderData: keepPreviousData,
  });

export const useSaveCoupon = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: AdminCouponInput }) =>
      id ? adminCouponService.update(id, input) : adminCouponService.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_COUPONS_KEY }),
  });
};

export const useDeleteCoupon = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminCouponService.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_COUPONS_KEY }),
  });
};
