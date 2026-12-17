"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { adminProductService } from "@/services/admin-product.service";
import type {
  AdminProductInput,
  AdminProductQuery,
  ProductDetailView,
} from "@/types/api.type";

export const ADMIN_PRODUCTS_KEY = ["admin", "products"] as const;
export const ADMIN_CATEGORIES_KEY = ["admin", "categories"] as const;

const detailKey = (id: string) => [...ADMIN_PRODUCTS_KEY, "detail", id] as const;

export const useAdminProducts = (query: AdminProductQuery) =>
  useQuery({
    queryKey: [...ADMIN_PRODUCTS_KEY, "list", query],
    queryFn: () => adminProductService.search(query),
    placeholderData: keepPreviousData,
  });

export const useAdminProduct = (id: string | undefined) =>
  useQuery({
    queryKey: detailKey(id ?? ""),
    queryFn: () => adminProductService.get(id as string),
    enabled: Boolean(id),
  });

export const useAdminCategories = () =>
  useQuery({
    queryKey: ADMIN_CATEGORIES_KEY,
    queryFn: () => adminProductService.categories(),
    staleTime: 60_000,
  });

/** Lists go stale after any change; the detail is replaced by the response. */
function useProductMutation<TVars>(
  mutationFn: (vars: TVars) => Promise<ProductDetailView>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (product) => {
      queryClient.setQueryData(detailKey(product.id), product);
      await queryClient.invalidateQueries({
        queryKey: [...ADMIN_PRODUCTS_KEY, "list"],
      });
    },
  });
}

export const useCreateProduct = () =>
  useProductMutation((input: AdminProductInput) =>
    adminProductService.create(input),
  );

export const useUpdateProduct = (id: string) =>
  useProductMutation((input: AdminProductInput) =>
    adminProductService.update(id, input),
  );

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminProductService.remove(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ADMIN_PRODUCTS_KEY }),
  });
};

/** Image changes alter the detail (and the list thumbnail): refetch both. */
function useImageMutation<TVars>(
  mutationFn: (vars: TVars) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ADMIN_PRODUCTS_KEY }),
  });
}

export const useUploadProductImages = (productId: string) =>
  useImageMutation((files: File[]) =>
    adminProductService.uploadImages(productId, files),
  );

export const useUpdateProductImage = () =>
  useImageMutation(
    (vars: { id: string; altText?: string; isPrimary?: boolean }) => {
      const { id, ...input } = vars;
      return adminProductService.updateImage(id, input);
    },
  );

export const useDeleteProductImage = () =>
  useImageMutation((id: string) =>
    adminProductService.removeImage(id),
  );
