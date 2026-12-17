import axiosInstance from "@/lib/api/axios";
import type {
  AdminProductInput,
  AdminProductQuery,
  CatalogCategory,
  ProductDetailView,
  ProductImage,
  ProductResponse,
} from "@/types/api.type";

/** Admin calls; the backend rejects them for anyone but an admin. */
export const adminProductService = {
  async search(query: AdminProductQuery): Promise<ProductResponse> {
    const { data } = await axiosInstance.get<ProductResponse>(
      "/product/search",
      { params: { sortBy: "created_desc", ...query } },
    );
    return data;
  },

  async get(id: string): Promise<ProductDetailView> {
    const { data } = await axiosInstance.get<ProductDetailView>(
      `/product/${id}`,
    );
    return data;
  },

  async create(input: AdminProductInput): Promise<ProductDetailView> {
    const { data } = await axiosInstance.post<ProductDetailView>(
      "/product",
      input,
    );
    return data;
  },

  async update(id: string, input: AdminProductInput): Promise<ProductDetailView> {
    const { data } = await axiosInstance.put<ProductDetailView>(
      `/product/${id}`,
      input,
    );
    return data;
  },

  /** Soft delete: past orders keep their snapshot. */
  async remove(id: string): Promise<void> {
    await axiosInstance.delete(`/product/${id}`);
  },

  async categories(): Promise<CatalogCategory[]> {
    const { data } = await axiosInstance.get<CatalogCategory[]>("/category");
    return data;
  },

  /** Up to 10 JPEG/PNG/GIF/WebP files of 5 MB; the first becomes primary if none is. */
  async uploadImages(productId: string, files: File[]): Promise<ProductImage[]> {
    const form = new FormData();
    for (const file of files) form.append("files", file);
    const { data } = await axiosInstance.post<ProductImage[]>(
      "/product-image/upload-and-create",
      form,
      {
        params: { productId },
        // The browser sets the multipart boundary; JSON would mangle FormData.
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120_000,
      },
    );
    return data;
  },

  async updateImage(
    id: string,
    input: { altText?: string; isPrimary?: boolean; displayOrder?: number },
  ): Promise<ProductImage> {
    const { data } = await axiosInstance.put<ProductImage>(
      `/product-image/${id}`,
      input,
    );
    return data;
  },

  async removeImage(id: string): Promise<void> {
    await axiosInstance.delete(`/product-image/${id}`);
  },
};
