import axiosInstance from "@/lib/api/axios";
import type {
  AdminReviewPage,
  AdminReviewQuery,
  CreateReviewDto,
  ProductReviews,
  Review,
  UpdateReviewDto,
} from "@/types/api.type";

export const reviewService = {
  /** Public; with a session the answer also carries the user's own review. */
  async forProduct(
    productId: string,
    query: { page: number; limit: number },
  ): Promise<ProductReviews> {
    const { data } = await axiosInstance.get<ProductReviews>(
      `/product/${productId}/reviews`,
      { params: query },
    );
    return data;
  },

  async create(input: CreateReviewDto): Promise<Review> {
    const { data } = await axiosInstance.post<Review>("/reviews", input);
    return data;
  },

  async update(id: string, input: UpdateReviewDto): Promise<Review> {
    const { data } = await axiosInstance.put<Review>(`/reviews/${id}`, input);
    return data;
  },

  /** Soft delete, by the author or an admin. */
  async remove(id: string): Promise<void> {
    await axiosInstance.delete(`/reviews/${id}`);
  },

  /** Admin: reviews of every product, newest first. */
  async page(query: AdminReviewQuery): Promise<AdminReviewPage> {
    const { data } = await axiosInstance.get<AdminReviewPage>("/reviews", {
      params: query,
    });
    return data;
  },
};
