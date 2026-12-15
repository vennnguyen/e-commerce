"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cartService } from "@/services/cart.service";
import type { AddCartItemInput, Cart } from "@/types/api.type";
import { useAuthSession } from "./user-auth";

export const CART_QUERY_KEY = ["cart"] as const;

/**
 * Guests have an anonymous session too, so the cart loads for every visitor
 * once a session exists (see `useEnsureAnonymousSession`).
 */
export const useCart = () => {
  const { data: session } = useAuthSession();
  return useQuery({
    queryKey: CART_QUERY_KEY,
    queryFn: cartService.get,
    enabled: Boolean(session?.isAuthenticated),
  });
};

function useCartMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<Cart>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (cart) => queryClient.setQueryData(CART_QUERY_KEY, cart),
  });
}

export const useAddCartItem = () =>
  useCartMutation((input: AddCartItemInput) => cartService.addItem(input));

export const useUpdateCartItem = () =>
  useCartMutation(({ itemId, quantity }: { itemId: string; quantity: number }) =>
    cartService.updateItem(itemId, quantity),
  );

export const useRemoveCartItem = () =>
  useCartMutation((itemId: string) => cartService.removeItem(itemId));

export const useApplyCartCoupon = () =>
  useCartMutation((code: string) => cartService.applyCoupon(code));

export const useRemoveCartCoupon = () =>
  useCartMutation(() => cartService.removeCoupon());
