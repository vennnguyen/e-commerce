import axiosInstance from "@/lib/api/axios";
import type { ProductResponse } from "@/types/api.type";

export const favoriteService = {
  async page(query: {
    page: number;
    limit: number;
    locale: string;
  }): Promise<ProductResponse> {
    const { data } = await axiosInstance.get<ProductResponse>("/favorites", {
      params: query,
    });
    return data;
  },

  /** Ids of every favorite product, to fill in the hearts on any page. */
  async ids(): Promise<string[]> {
    const { data } = await axiosInstance.get<string[]>("/favorites/ids");
    return data;
  },

  async add(productId: string): Promise<void> {
    await axiosInstance.post("/favorites", { productId });
  },

  async remove(productId: string): Promise<void> {
    await axiosInstance.delete(`/favorites/${productId}`);
  },
};
