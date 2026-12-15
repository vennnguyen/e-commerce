"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { profileService } from "@/services/profile.service";
import type { CreateAddressDto, UpdateAddressDto } from "@/types/api.type";
import { useCurrentUser } from "./user-auth";

export const PROFILE_QUERY_KEY = ["profile"] as const;
export const ADDRESSES_QUERY_KEY = ["profile", "addresses"] as const;

/** Only registered users have a profile; guests would get 403. */
export const useProfile = () => {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: profileService.get,
    enabled: Boolean(user),
  });
};

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: profileService.update,
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_QUERY_KEY, profile);
      void queryClient.invalidateQueries({ queryKey: ["auth", "session"] });
    },
  });
};

export const useAddresses = () => {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: ADDRESSES_QUERY_KEY,
    queryFn: profileService.listAddresses,
    enabled: Boolean(user),
  });
};

// Changing one address can move the default flag on another, so refetch the list.
function useAddressMutation<TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ADDRESSES_QUERY_KEY }),
  });
}

export const useCreateAddress = () =>
  useAddressMutation((input: CreateAddressDto) =>
    profileService.createAddress(input),
  );

export const useUpdateAddress = () =>
  useAddressMutation(({ id, input }: { id: string; input: UpdateAddressDto }) =>
    profileService.updateAddress(id, input),
  );

export const useRemoveAddress = () =>
  useAddressMutation((id: string) => profileService.removeAddress(id));
