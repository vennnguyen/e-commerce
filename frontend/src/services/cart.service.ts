import axiosInstance from "@/lib/api/axios";
import type { AddCartItemInput, Cart } from "@/types/api.type";

// Every call returns the whole cart, so callers can replace the cached copy.
export const cartService = {
  async get(): Promise<Cart> {
    const { data } = await axiosInstance.get<Cart>("/cart");
    return data;
  },

  async addItem(input: AddCartItemInput): Promise<Cart> {
    const { data } = await axiosInstance.post<Cart>("/cart/items", input);
    return data;
  },

  async updateItem(itemId: string, quantity: number): Promise<Cart> {
    const { data } = await axiosInstance.put<Cart>(`/cart/items/${itemId}`, {
      quantity,
    });
    return data;
  },

  async removeItem(itemId: string): Promise<Cart> {
    const { data } = await axiosInstance.delete<Cart>(`/cart/items/${itemId}`);
    return data;
  },

  /** 400 with the reason when the code does not apply to the cart. */
  async applyCoupon(code: string): Promise<Cart> {
    const { data } = await axiosInstance.post<Cart>("/cart/coupon", { code });
    return data;
  },

  async removeCoupon(): Promise<Cart> {
    const { data } = await axiosInstance.delete<Cart>("/cart/coupon");
    return data;
  },
};
