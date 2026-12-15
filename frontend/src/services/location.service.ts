import axiosInstance from "@/lib/api/axios";
import type { Province, Ward } from "@/types/api.type";

// Public lists for the address form: province → ward (no districts since 07/2025).
export const locationService = {
  /** Sorted by Vietnamese name. */
  async listProvinces(): Promise<Province[]> {
    const { data } = await axiosInstance.get<Province[]>(
      "/locations/provinces",
    );
    return data;
  },

  /** Sorted by Vietnamese name. */
  async listWards(provinceCode: string): Promise<Ward[]> {
    const { data } = await axiosInstance.get<Ward[]>(
      `/locations/provinces/${encodeURIComponent(provinceCode)}/wards`,
    );
    return data;
  },
};
