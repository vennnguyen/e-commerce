"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { defaultLocale } from "@/i18n/config";
import { adminI18nService, i18nService } from "@/services/i18n.service";
import type {
  AdminLocaleInput,
  LocaleConfig,
  MessageTree,
  ProductContentInput,
} from "@/types/api.type";

/**
 * Translated names for lists that carry only the original ones (the cart).
 * Returns a lookup that falls back to the original name.
 */
export const useProductNames = (productIds: string[]) => {
  const locale = useLocale();
  const ids = [...new Set(productIds)].sort().slice(0, 100);
  const { data } = useQuery({
    queryKey: ["product-names", locale, ids],
    queryFn: () => i18nService.productTranslations(ids, locale),
    enabled: locale !== defaultLocale && ids.length > 0,
    // Keeps the names while a line is added or removed.
    placeholderData: (previous) => previous,
    staleTime: 5 * 60 * 1000,
  });
  return (productId: string, original: string) =>
    data?.find((row) => row.productId === productId)?.name ?? original;
};

const ADMIN_LOCALES_KEY = ["admin", "locales"] as const;
const categoryKey = (id: string) => ["admin", "i18n", "category", id] as const;
const contentKey = (id: string, locale: string) =>
  ["admin", "i18n", "product", id, locale] as const;
const messagesKey = (locale: string) =>
  ["admin", "i18n", "messages", locale] as const;

export const useAdminLocales = () =>
  useQuery({
    queryKey: ADMIN_LOCALES_KEY,
    queryFn: () => adminI18nService.locales(),
  });

/** Is there any language to translate into, besides the original one? */
export const useHasTranslations = () => {
  const { data } = useAdminLocales();
  return data?.some((locale) => !locale.isDefault) ?? false;
};

export const useSaveLocale = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: AdminLocaleInput }) =>
      id
        ? adminI18nService.updateLocale(id, input)
        : adminI18nService.createLocale(input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ADMIN_LOCALES_KEY }),
  });
};

export const useDeleteLocale = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminI18nService.removeLocale(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ADMIN_LOCALES_KEY }),
  });
};

export const useCategoryTranslations = (id: string) =>
  useQuery({
    queryKey: categoryKey(id),
    queryFn: () => adminI18nService.categoryTranslations(id),
  });

/** `input: null` removes the translation. */
export const useSaveCategoryTranslation = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      locale,
      input,
    }: {
      locale: string;
      input: { name: string; description: string | null } | null;
    }) =>
      input
        ? adminI18nService.saveCategoryTranslation(id, locale, input)
        : adminI18nService.removeCategoryTranslation(id, locale),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: categoryKey(id) }),
  });
};

export const useProductContent = (id: string, locale: string) =>
  useQuery({
    queryKey: contentKey(id, locale),
    queryFn: () => adminI18nService.productContent(id, locale),
    enabled: Boolean(locale),
    // The product may have been edited since: its texts and ids are in here.
    staleTime: 0,
    gcTime: 0,
    // Refetching under an open form would not reach its fields anyway.
    refetchOnWindowFocus: false,
  });

export const useSaveProductContent = (id: string, locale: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductContentInput) =>
      adminI18nService.saveProductContent(id, locale, input),
    onSuccess: (content) =>
      queryClient.setQueryData(contentKey(id, locale), content),
  });
};

export const useAdminMessages = (locale: string) =>
  useQuery({
    queryKey: messagesKey(locale),
    queryFn: () => adminI18nService.messages(locale),
    refetchOnWindowFocus: false,
  });

export const useSaveMessages = (locale: string, localeId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      current,
      configJson,
    }: {
      current: LocaleConfig | null;
      configJson: MessageTree;
    }) => adminI18nService.saveMessages(current, localeId, configJson),
    onSuccess: (config) =>
      queryClient.setQueryData(messagesKey(locale), config),
  });
};
