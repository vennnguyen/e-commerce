import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCurrentUser } from "@/hooks/user-auth";
import { reviewService } from "@/services/review.service";
import type {
  AdminReviewQuery,
  CreateReviewDto,
  ProductReviews,
  UpdateReviewDto,
} from "@/types/api.type";

const REVIEWS_KEY = ["reviews"] as const;

/**
 * `firstPage` came with the server-rendered page. It is enough for a guest;
 * a signed-in user refetches it, because it does not carry their own review.
 */
export const useProductReviews = (
  productId: string,
  page: number,
  firstPage: ProductReviews,
) => {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: [...REVIEWS_KEY, "product", productId, user?.id ?? "guest", page],
    queryFn: () =>
      reviewService.forProduct(productId, { page, limit: firstPage.limit }),
    enabled: Boolean(user) || page > 1,
    placeholderData: (previous) => (page === 1 ? firstPage : (previous ?? firstPage)),
  });
};

export const useAdminReviews = (query: AdminReviewQuery) =>
  useQuery({
    queryKey: [...REVIEWS_KEY, "admin", query],
    queryFn: () => reviewService.page(query),
    placeholderData: keepPreviousData,
  });

/** Every write refreshes the lists, also after a failure (e.g. 409). */
function useReviewMutation<TInput, TResult>(
  mutationFn: (input: TInput) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: REVIEWS_KEY }),
  });
}

export const useCreateReview = () =>
  useReviewMutation((input: CreateReviewDto) => reviewService.create(input));

export const useUpdateReview = () =>
  useReviewMutation(({ id, input }: { id: string; input: UpdateReviewDto }) =>
    reviewService.update(id, input),
  );

export const useDeleteReview = () =>
  useReviewMutation((id: string) => reviewService.remove(id));
