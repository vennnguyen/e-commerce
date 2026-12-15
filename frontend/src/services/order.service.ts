import axiosInstance from "@/lib/api/axios";
import type {
  CheckoutInput,
  CreateOrderInput,
  Order,
  OrderHistoryPage,
  OrderStatus,
  OrderSummary,
} from "@/types/api.type";

export const orderService = {
  /** Places the whole cart (with its coupon) and empties it. */
  async checkout(input: CheckoutInput = {}): Promise<Order> {
    const { data } = await axiosInstance.post<Order>("/cart/checkout", input);
    return data;
  },

  /** "Buy now": an order from the given items; the cart is untouched. */
  async create(input: CreateOrderInput): Promise<Order> {
    const { data } = await axiosInstance.post<Order>("/orders", input);
    return data;
  },

  async list(): Promise<OrderSummary[]> {
    const { data } = await axiosInstance.get<OrderSummary[]>("/orders");
    return data;
  },

  async history(params: {
    page?: number;
    pageSize?: number;
    status?: OrderStatus;
  }): Promise<OrderHistoryPage> {
    const { data } = await axiosInstance.get<OrderHistoryPage>(
      "/profile/orders",
      { params },
    );
    return data;
  },

  async get(id: string): Promise<Order> {
    const { data } = await axiosInstance.get<Order>(`/orders/${id}`);
    return data;
  },

  /** Pending orders only: change the delivery address or note. */
  async update(
    id: string,
    input: { addressId?: string; customerNote?: string | null },
  ): Promise<Order> {
    const { data } = await axiosInstance.put<Order>(`/orders/${id}`, input);
    return data;
  },

  /** Cancels (stock and coupon are released); allowed before shipping. */
  async cancel(id: string): Promise<void> {
    await axiosInstance.delete(`/orders/${id}`);
  },
};
