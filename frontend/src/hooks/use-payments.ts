"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { paymentService } from "@/services/payment.service";
import type { CreatePaymentInput } from "@/types/api.type";
import { ORDERS_QUERY_KEY } from "./use-orders";

export const PAYMENTS_QUERY_KEY = ["payments"] as const;

/** Choosing a method changes the order's payment fields and expiry. */
export const useCreatePayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePaymentInput) => paymentService.create(input),
    // Awaited by mutateAsync: the order is fresh (also when no page shows it
    // yet, e.g. right after checkout) before the caller navigates to it.
    onSuccess: async (payment) => {
      void queryClient.invalidateQueries({ queryKey: PAYMENTS_QUERY_KEY });
      await queryClient.invalidateQueries({
        queryKey: [...ORDERS_QUERY_KEY, payment.orderId],
        refetchType: "all",
      });
    },
  });
};

/** Polls while a payOS payment is pending (e.g. on a QR page). */
export const usePaymentStatus = (id: string | null | undefined) =>
  useQuery({
    queryKey: [...PAYMENTS_QUERY_KEY, id, "status"],
    queryFn: () => paymentService.status(id as string),
    enabled: Boolean(id),
    refetchInterval: (query) =>
      query.state.data?.status === "pending" ? 5000 : false,
  });

/** For the `/payment/result` page payOS redirects to. */
export const usePayosReturn = (params: Record<string, string> | null) =>
  useQuery({
    queryKey: [...PAYMENTS_QUERY_KEY, "payos-return", params],
    queryFn: () => paymentService.payosReturn(params as Record<string, string>),
    enabled: Boolean(params?.orderCode),
    retry: false,
  });
