import axiosInstance from "@/lib/api/axios";
import type {
  CreateAddressDto,
  Profile,
  ProfileAddress,
  UpdateAddressDto,
  UpdateProfileDto,
} from "@/types/api.type";

export const profileService = {
  async get(): Promise<Profile> {
    const { data } = await axiosInstance.get<Profile>("/profile");
    return data;
  },

  async update(input: UpdateProfileDto): Promise<Profile> {
    const { data } = await axiosInstance.patch<Profile>("/profile", input);
    return data;
  },

  /** Default address first, then newest. */
  async listAddresses(): Promise<ProfileAddress[]> {
    const { data } = await axiosInstance.get<ProfileAddress[]>(
      "/profile/addresses",
    );
    return data;
  },

  async createAddress(input: CreateAddressDto): Promise<ProfileAddress> {
    const { data } = await axiosInstance.post<ProfileAddress>(
      "/profile/addresses",
      input,
    );
    return data;
  },

  async updateAddress(
    id: string,
    input: UpdateAddressDto,
  ): Promise<ProfileAddress> {
    const { data } = await axiosInstance.patch<ProfileAddress>(
      `/profile/addresses/${id}`,
      input,
    );
    return data;
  },

  async removeAddress(id: string): Promise<void> {
    await axiosInstance.delete(`/profile/addresses/${id}`);
  },
};
