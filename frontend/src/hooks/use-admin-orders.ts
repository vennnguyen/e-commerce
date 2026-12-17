import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { adminOrderService } from "@/services/admin-order.service";
import type {
  AdminOrderQuery,
  AdminOrderStatusInput,
  AdminPaymentQuery,
  AdminPaymentStatusInput,
} from "@/types/api.type";

export const ADMIN_ORDERS_KEY = ["admin", "orders"] as const;
export const ADMIN_PAYMENTS_KEY = ["admin", "payments"] as const;

export const useAdminOrders = (query: AdminOrderQuery) =>
  useQuery({
    queryKey: [...ADMIN_ORDERS_KEY, "page", query],
    queryFn: () => adminOrderService.page(query),
    placeholderData: keepPreviousData,
  });

export const useAdminOrder = (id: string) =>
  useQuery({
    queryKey: [...ADMIN_ORDERS_KEY, "detail", id],
    queryFn: () => adminOrderService.detailed(id),
  });

export const useAdminPayments = (query: AdminPaymentQuery, enabled = true) =>
  useQuery({
    queryKey: [...ADMIN_PAYMENTS_KEY, query],
    queryFn: () => adminOrderService.payments(query),
    placeholderData: keepPreviousData,
    enabled,
  });

/**
 * A status change can move payments (delivering COD completes it, cancelling
 * closes pending ones) and a payment change moves its order, so both refresh.
 */
const useRefreshOrdersAndPayments = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ADMIN_ORDERS_KEY }),
      queryClient.invalidateQueries({ queryKey: ADMIN_PAYMENTS_KEY }),
    ]);
};

export const useSetOrderStatus = (id: string) => {
  const refresh = useRefreshOrdersAndPayments();
  return useMutation({
    mutationFn: (input: AdminOrderStatusInput) => adminOrderService.setStatus(id, input),
    onSettled: refresh,
  });
};

export type PaymentAction = "complete" | "refund";

export const usePaymentAction = () => {
  const refresh = useRefreshOrdersAndPayments();
  return useMutation({
    mutationFn: ({ id, action, input }: { id: string; action: PaymentAction; input: AdminPaymentStatusInput }) =>
      action === "complete"
        ? adminOrderService.completePayment(id, input)
        : adminOrderService.refundPayment(id, input),
    onSettled: refresh,
  });
};
