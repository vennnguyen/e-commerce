import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { useCurrentUser } from "@/hooks/user-auth";
import { favoriteService } from "@/services/favorite.service";

// The user id is part of every key, so one account never sees another's list.
const favoritesKey = (userId: string | undefined) =>
  ["favorites", userId] as const;
const idsKey = (userId: string | undefined) =>
  [...favoritesKey(userId), "ids"] as const;
const TOGGLE_KEY = ["favorites", "toggle"] as const;

/** Ids of the signed-in user's favorites; guests have none. */
export const useFavoriteIds = () => {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: idsKey(user?.id),
    queryFn: () => favoriteService.ids(),
    enabled: Boolean(user),
    staleTime: 5 * 60 * 1000,
  });
};

export const useFavorites = (query: { page: number; limit: number }) => {
  const { data: user } = useCurrentUser();
  const locale = useLocale();
  return useQuery({
    queryKey: [...favoritesKey(user?.id), "page", query],
    queryFn: () => favoriteService.page({ ...query, locale }),
    enabled: Boolean(user),
    placeholderData: keepPreviousData,
  });
};

/** Fills or empties the heart at once, and puts it back if the request fails. */
export const useToggleFavorite = () => {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  const key = idsKey(user?.id);

  const setFavorite = (productId: string, favorite: boolean) =>
    queryClient.setQueryData<string[]>(key, (ids = []) => {
      const others = ids.filter((id) => id !== productId);
      return favorite ? [productId, ...others] : others;
    });

  return useMutation({
    mutationKey: TOGGLE_KEY,
    // One at a time: quick clicks reach the server in the order they were made.
    scope: { id: "favorites" },
    mutationFn: ({
      productId,
      favorite,
    }: {
      productId: string;
      favorite: boolean;
    }) =>
      favorite
        ? favoriteService.add(productId)
        : favoriteService.remove(productId),
    onMutate: async ({ productId, favorite }) => {
      await queryClient.cancelQueries({ queryKey: key });
      setFavorite(productId, favorite);
    },
    onError: (_error, { productId, favorite }) => {
      setFavorite(productId, !favorite);
    },
    onSettled: () => {
      // Refetching while another click is pending would undo its heart.
      if (queryClient.isMutating({ mutationKey: TOGGLE_KEY }) > 1) return;
      return queryClient.invalidateQueries({
        queryKey: favoritesKey(user?.id),
      });
    },
  });
};
