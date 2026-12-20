"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Search } from "lucide-react"
import { SearchBox } from "@/components/header/header-search-box"
import { cn } from "@/lib/utils"

/** The magnifier of the desktop header, which opens the search box. */
export function SearchBar() {
  const t = useTranslations("header")
  const [expanded, setExpanded] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!expanded) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setExpanded(false)
      buttonRef.current?.focus()
    }
    const onClickOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setExpanded(false)
    }
    window.addEventListener("keydown", onKey)
    document.addEventListener("mousedown", onClickOutside)
    return () => {
      window.removeEventListener("keydown", onKey)
      document.removeEventListener("mousedown", onClickOutside)
    }
  }, [expanded])

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        suppressHydrationWarning
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-label={t("openSearch")}
        className={cn(
          "flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-sm transition-all duration-150 ease-out",
          expanded
            ? "scale-105 border-primary bg-primary/5 text-primary"
            : "border-border bg-secondary/30 text-foreground hover:scale-105 hover:border-primary/50 hover:bg-primary/5 hover:text-primary active:scale-95",
        )}
      >
        <Search className="h-[18px] w-[18px]" aria-hidden />
      </button>

      {expanded && (
        <div className="absolute right-0 top-13 z-50 w-96 rounded-2xl border border-border bg-background p-3 shadow-xl animate-in fade-in slide-in-from-top-2 duration-150">
          <SearchBox autoFocus onNavigate={() => setExpanded(false)} />
        </div>
      )}
    </div>
  )
}
