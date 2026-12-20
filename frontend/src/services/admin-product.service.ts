import axiosInstance from "@/lib/api/axios";
import { shrinkImage } from "@/lib/shrink-image";
import type {
  AdminProductInput,
  AdminProductQuery,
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


  /** Up to 10 JPEG/PNG/GIF/WebP files of 5 MB; the first becomes primary if none is. */
  async uploadImages(productId: string, files: File[]): Promise<ProductImage[]> {
    const created: ProductImage[] = [];
    // One request each: some hosts limit the size of a request to a few MB.
    for (const file of files) {
      const form = new FormData();
      form.append("files", await shrinkImage(file));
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
      created.push(...data);
    }
    return created;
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
