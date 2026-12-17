import axiosInstance from "@/lib/api/axios";
import type { AdminCategory, AdminCategoryInput } from "@/types/api.type";

export const adminCategoryService = {
  /** Every category, hidden ones included (admin only). */
  async list(): Promise<AdminCategory[]> {
    const { data } = await axiosInstance.get<AdminCategory[]>("/category", {
      params: { includeInactive: true },
    });
    return data;
  },

  async create(input: AdminCategoryInput): Promise<AdminCategory> {
    const { data } = await axiosInstance.post<AdminCategory>("/category", input);
    return data;
  },

  async update(id: string, input: AdminCategoryInput): Promise<AdminCategory> {
    const { data } = await axiosInstance.put<AdminCategory>(`/category/${id}`, input);
    return data;
  },

  /** Refused while the category has subcategories or products. */
  async remove(id: string): Promise<void> {
    await axiosInstance.delete(`/category/${id}`);
  },
};
