import axiosInstance from "@/lib/api/axios";
import type {
  AdminLocaleInput,
  CategoryTranslation,
  LocaleConfig,
  MessageTree,
  ProductContent,
  ProductContentInput,
  ProductTranslation,
  SiteLocale,
  SiteLocales,
} from "@/types/api.type";

const SOURCE = "ecommerce-frontend";

/** Public. Products without a translation are left out (at most 100 ids). */
export const i18nService = {
  async productTranslations(
    ids: string[],
    locale: string,
  ): Promise<ProductTranslation[]> {
    const { data } = await axiosInstance.get<ProductTranslation[]>(
      "/i18n/products/translations/batch",
      { params: { ids: ids.join(","), locale } },
    );
    return data;
  },
};

export const adminI18nService = {
  /** Hidden languages included. */
  async locales(): Promise<SiteLocale[]> {
    const { data } = await axiosInstance.get<SiteLocales>("/i18n/locales", {
      params: { includeInactive: true },
    });
    return data.locales;
  },

  async createLocale(input: AdminLocaleInput): Promise<void> {
    await axiosInstance.post("/i18n/locales", input);
  },

  async updateLocale(id: string, input: AdminLocaleInput): Promise<void> {
    await axiosInstance.put(`/i18n/locales/${id}`, input);
  },

  /** Refused while anything is translated into the language. */
  async removeLocale(id: string): Promise<void> {
    await axiosInstance.delete(`/i18n/locales/${id}`);
  },

  async categoryTranslations(id: string): Promise<CategoryTranslation[]> {
    const { data } = await axiosInstance.get<CategoryTranslation[]>(
      `/i18n/categories/${id}/translations`,
    );
    return data;
  },

  async saveCategoryTranslation(
    id: string,
    locale: string,
    input: { name: string; description: string | null },
  ): Promise<void> {
    await axiosInstance.put(`/i18n/categories/${id}/translations/${locale}`, input);
  },

  async removeCategoryTranslation(id: string, locale: string): Promise<void> {
    await axiosInstance.delete(`/i18n/categories/${id}/translations/${locale}`);
  },

  async productContent(id: string, locale: string): Promise<ProductContent> {
    const { data } = await axiosInstance.get<ProductContent>(
      `/i18n/products/${id}/content/${locale}`,
    );
    return data;
  },

  async saveProductContent(
    id: string,
    locale: string,
    input: ProductContentInput,
  ): Promise<ProductContent> {
    const { data } = await axiosInstance.put<ProductContent>(
      `/i18n/products/${id}/content/${locale}`,
      input,
    );
    return data;
  },

  /** The storefront's text overrides in one language, if there are any. */
  async messages(locale: string): Promise<LocaleConfig | null> {
    const { data } = await axiosInstance.get<LocaleConfig[]>(
      "/i18n/locale-configs",
      { params: { source: SOURCE, locale } },
    );
    return data[0] ?? null;
  },

  /** Replaces all overrides of the language. */
  async saveMessages(
    current: LocaleConfig | null,
    localeId: string,
    configJson: MessageTree,
  ): Promise<LocaleConfig> {
    const { data } = current
      ? await axiosInstance.put<LocaleConfig>(
          `/i18n/locale-configs/${current.id}`,
          { configJson },
        )
      : await axiosInstance.post<LocaleConfig>("/i18n/locale-configs", {
          localeId,
          source: SOURCE,
          configJson,
        });
    return data;
  },
};
