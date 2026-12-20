import axiosInstance from "@/lib/api/axios";
import type { ProductSuggestion } from "@/types/api.type";

export const searchService = {
  /** Products matching what was typed so far, best first. */
  async suggest(
    params: { query: string; size: number; locale: string },
    signal?: AbortSignal,
  ): Promise<ProductSuggestion[]> {
    const { data } = await axiosInstance.get<ProductSuggestion[]>(
      "/elk-product/suggest",
      { params, signal },
    );
    return data;
  },
};
