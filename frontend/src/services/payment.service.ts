import axiosInstance from "@/lib/api/axios";
import type {
  CreatePaymentInput,
  Payment,
  PaymentResult,
} from "@/types/api.type";

export const paymentService = {
  /**
   * cod: the order waits for the shop to confirm. bank_transfer: returns a
   * payOS `checkoutUrl` (503 while payOS is not configured).
   */
  async create(input: CreatePaymentInput): Promise<Payment> {
    const { data } = await axiosInstance.post<Payment>("/payments", input);
    return data;
  },

  /** A pending payOS payment is checked with payOS first. */
  async status(id: string): Promise<Payment> {
    const { data } = await axiosInstance.get<Payment>(`/payments/${id}/status`);
    return data;
  },

  /** Pass the query string payOS added to the return/cancel URL. */
  async payosReturn(params: Record<string, string>): Promise<PaymentResult> {
    const { data } = await axiosInstance.get<PaymentResult>(
      "/payments/return/payos",
      { params },
    );
    return data;
  },
};
