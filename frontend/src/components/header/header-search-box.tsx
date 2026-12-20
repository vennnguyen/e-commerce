"use client"

import { useId, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Search, X } from "lucide-react"
import { ProductImage } from "@/components/product/product-image"
import { useProductSuggestions } from "@/hooks/use-product-suggestions"
import { formatVnd } from "@/lib/format"
import { cn } from "@/lib/utils"

interface SearchBoxProps {
  autoFocus?: boolean
  /** Runs when the visitor leaves for a product or the results page. */
  onNavigate: () => void
}

/**
 * Search input with product suggestions (WAI-ARIA combobox: the arrow keys move
 * through the list while the focus stays in the input).
 */
export function SearchBox({ autoFocus, onNavigate }: SearchBoxProps) {
  const t = useTranslations("header")
  const router = useRouter()
  const listId = useId()
  const [value, setValue] = useState("")
  const [active, setActive] = useState(-1)
  const { suggestions, isStale } = useProductSuggestions(value)

  const query = value.trim()
  const resultsHref = query
    ? `/product/catalog?q=${encodeURIComponent(query)}`
    : "/product/catalog"
  const options = suggestions?.length
    ? [...suggestions.map((product) => `/product/${product.id}`), resultsHref]
    : []

  const change = (text: string) => {
    setValue(text)
    setActive(-1)
  }
  const leave = () => {
    change("")
    onNavigate()
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // Enter that only confirms a word of an input method (Vietnamese, ...).
    if (event.nativeEvent.isComposing) return
    if (event.key === "Enter") {
      event.preventDefault()
      router.push(options[active] ?? resultsHref)
      leave()
    } else if (options.length && event.key === "ArrowDown") {
      event.preventDefault()
      setActive((active + 1) % options.length)
    } else if (options.length && event.key === "ArrowUp") {
      event.preventDefault()
      setActive(active <= 0 ? options.length - 1 : active - 1)
    }
  }

  const optionProps = (index: number) => ({
    id: `${listId}-${index}`,
    role: "option",
    "aria-selected": index === active,
    tabIndex: -1,
    href: options[index],
    prefetch: false,
    onClick: leave,
    onMouseEnter: () => setActive(index),
  })

  return (
    <div role="search">
      <div className="flex h-11 items-center gap-2.5 rounded-full border border-border bg-secondary/40 px-4 transition-colors focus-within:border-primary focus-within:bg-background">
        <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-label={t("searchPlaceholder")}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={100}
          autoFocus={autoFocus}
          value={value}
          onChange={(event) => change(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t("searchPlaceholder")}
          className="min-w-0 flex-1 bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground"
        />
        {value && (
          <button
            type="button"
            onClick={() => change("")}
            aria-label={t("clearSearch")}
            className="cursor-pointer rounded-full p-1 text-foreground transition-colors hover:bg-secondary hover:text-primary"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
      </div>

      <div
        id={listId}
        role="listbox"
        aria-label={t("suggestions")}
        className={cn("transition-opacity", isStale && "opacity-60")}
      >
        {suggestions && options.length > 0 && (
          <div role="presentation" className="pt-2">
            {suggestions.map((product, index) => (
              <Link
                key={product.id}
                {...optionProps(index)}
                className={cn(
                  "flex items-center gap-3 rounded-xl p-2",
                  index === active && "bg-secondary",
                )}
              >
                <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-white">
                  <ProductImage src={product.imageUrl} alt="" sizes="44px" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
                    {product.name}
                  </span>
                  <span className="text-xs font-semibold text-primary">
                    {formatVnd(product.price)}
                  </span>
                </span>
              </Link>
            ))}
            <Link
              {...optionProps(suggestions.length)}
              className={cn(
                "mt-1 block truncate rounded-xl px-3 py-2.5 text-sm font-semibold text-primary",
                active === suggestions.length && "bg-secondary",
              )}
            >
              {t("seeAllResults", { query })}
            </Link>
          </div>
        )}
      </div>
      <p role="status" className="px-3 text-sm text-muted-foreground">
        {suggestions?.length === 0 && !isStale && (
          <span className="block pt-3">{t("noSuggestions")}</span>
        )}
      </p>
    </div>
  )
}
