import axiosInstance from "@/lib/api/axios";
import type {
  AdminOrderDetailed,
  AdminOrderPage,
  AdminOrderQuery,
  AdminOrderStatusInput,
  AdminPayment,
  AdminPaymentPage,
  AdminPaymentQuery,
  AdminPaymentStatusInput,
  Order,
} from "@/types/api.type";

export const adminOrderService = {
  async page(query: AdminOrderQuery): Promise<AdminOrderPage> {
    const { data } = await axiosInstance.get<AdminOrderPage>("/orders/page", {
      params: query,
    });
    return data;
  },

  async detailed(id: string): Promise<AdminOrderDetailed> {
    const { data } = await axiosInstance.get<AdminOrderDetailed>(`/orders/${id}/detailed`);
    return data;
  },

  /** Follows ORDER_TRANSITIONS on the server; cancelling releases stock. */
  async setStatus(id: string, input: AdminOrderStatusInput): Promise<Order> {
    const { data } = await axiosInstance.put<Order>(`/orders/${id}`, input);
    return data;
  },

  async payments(query: AdminPaymentQuery): Promise<AdminPaymentPage> {
    const { data } = await axiosInstance.get<AdminPaymentPage>("/payments/page", {
      params: query,
    });
    return data;
  },

  /** Money received outside payOS's webhook (COD collected, manual transfer check). */
  async completePayment(id: string, input: AdminPaymentStatusInput): Promise<AdminPayment> {
    const { data } = await axiosInstance.patch<AdminPayment>(`/payments/${id}/complete`, input);
    return data;
  },

  /** Records a refund the shop made itself; no money moves here. */
  async refundPayment(id: string, input: AdminPaymentStatusInput): Promise<AdminPayment> {
    const { data } = await axiosInstance.patch<AdminPayment>(`/payments/${id}/refund`, input);
    return data;
  },
};
