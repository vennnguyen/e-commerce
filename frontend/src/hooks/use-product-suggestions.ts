import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { searchService } from "@/services/search.service";

const TYPING_PAUSE_MS = 200;
const MIN_LENGTH = 2;

/** Suggestions for a search box; asks the server only when typing pauses. */
export const useProductSuggestions = (text: string, size = 5) => {
  const locale = useLocale();
  const current = text.trim();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setQuery(current), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [current]);

  const enabled = current.length >= MIN_LENGTH && query.length >= MIN_LENGTH;
  const { data, isPlaceholderData } = useQuery({
    queryKey: ["product-suggestions", locale, query, size],
    queryFn: ({ signal }) =>
      searchService.suggest({ query, size, locale }, signal),
    enabled,
    staleTime: 60 * 1000,
    // The old list stays until the new one arrives, so it does not flicker.
    placeholderData: keepPreviousData,
    retry: false,
  });

  return {
    suggestions: enabled ? data : undefined,
    /** The list still belongs to an earlier text. */
    isStale: isPlaceholderData || query !== current,
  };
};
