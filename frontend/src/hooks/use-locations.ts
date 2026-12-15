"use client";

import { useQuery } from "@tanstack/react-query";
import { locationService } from "@/services/location.service";

// The lists only change with a backend migration, so keep them for the session.
const LOCATION_CACHE = {
  staleTime: Infinity,
  gcTime: 24 * 60 * 60 * 1000,
} as const;

export const useProvinces = () =>
  useQuery({
    queryKey: ["locations", "provinces"],
    queryFn: locationService.listProvinces,
    ...LOCATION_CACHE,
  });

/** Disabled until a province is chosen. */
export const useWards = (provinceCode: string | null | undefined) =>
  useQuery({
    queryKey: ["locations", "wards", provinceCode],
    queryFn: () => locationService.listWards(provinceCode as string),
    enabled: Boolean(provinceCode),
    ...LOCATION_CACHE,
  });
