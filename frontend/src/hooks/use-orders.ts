"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orderService } from "@/services/order.service";
import type {
  CheckoutInput,
  CreateOrderInput,
  OrderStatus,
} from "@/types/api.type";
import { CART_QUERY_KEY } from "./use-cart";
import { useCurrentUser } from "./user-auth";

export const ORDERS_QUERY_KEY = ["orders"] as const;

/** Orders need a registered account; guests would get 403. */
export const useOrderHistory = (
  params: { page?: number; pageSize?: number; status?: OrderStatus } = {},
) => {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: [...ORDERS_QUERY_KEY, "history", params],
    queryFn: () => orderService.history(params),
    enabled: Boolean(user),
  });
};

export const useOrder = (id: string | null | undefined) => {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: [...ORDERS_QUERY_KEY, id],
    queryFn: () => orderService.get(id as string),
    enabled: Boolean(user && id),
  });
};

/** Placing an order changes stock and empties the cart. */
export const useCheckout = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckoutInput) => orderService.checkout(input),
    onSuccess: (order) => {
      queryClient.setQueryData([...ORDERS_QUERY_KEY, order.id], order);
      void queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
    },
  });
};

export const useBuyNow = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateOrderInput) => orderService.create(input),
    onSuccess: (order) => {
      queryClient.setQueryData([...ORDERS_QUERY_KEY, order.id], order);
      void queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
    },
  });
};

export const useCancelOrder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => orderService.cancel(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY }),
  });
};
