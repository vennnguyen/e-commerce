"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { Loader2 } from "lucide-react"
import { SearchBox } from "@/components/header/header-search-box"
import { Button } from "@/components/ui/button"
import { LanguageSwitcher, type Language } from "@/components/ui/language-switcher"
import type { User } from "@/types/api.type"

interface MobileMenuProps {
  isOpen: boolean
  onClose: () => void
  user: User | null
  loading: boolean
  isSigningOut?: boolean
  onSignOut: () => void
  shopCatalogHref: string
  signInHref: string
  languages: Language[]
}

export function MobileMenu({
  isOpen,
  onClose,
  user,
  loading,
  isSigningOut = false,
  onSignOut,
  shopCatalogHref,
  signInHref,
  languages,
}: MobileMenuProps) {
  const t = useTranslations("header")
  const pathname = usePathname()

  const isHomeActive = pathname === "/"
  const isProductsActive = pathname.startsWith("/product")

  if (!isOpen) return null

  return (
    <div id="mobile-menu" className="lg:hidden border-t border-border py-5 bg-background/98 backdrop-blur-lg animate-in slide-in-from-top-4 duration-300 rounded-b-2xl shadow-xl px-1">
      <nav className="flex flex-col gap-1 mb-5">
        <Link href="/" onClick={onClose} aria-current={isHomeActive ? "page" : undefined} className={`header-mobile-nav-link ${isHomeActive ? "header-mobile-nav-link-active" : ""}`}>
          {t("home")}
        </Link>
        <Link href={shopCatalogHref} onClick={onClose} aria-current={isProductsActive ? "page" : undefined} className={`header-mobile-nav-link ${isProductsActive ? "header-mobile-nav-link-active" : ""}`}>
          {t("products")}
        </Link>
        <Link href="/account?tab=favorites" onClick={onClose} className="header-mobile-nav-link">
          {t("favorites")}
        </Link>
        <Link href="/support" onClick={onClose} className="header-mobile-nav-link">{t("support")}</Link>
        <a href="#contact" onClick={onClose} className="header-mobile-nav-link">{t("contact")}</a>
      </nav>

      <div className="border-t border-border pt-5 flex flex-col gap-4 px-2">
        <SearchBox onNavigate={onClose} />

        <div className="flex items-center gap-3">
          <LanguageSwitcher languages={languages} className="header-icon-btn !text-foreground hover:!bg-primary/5 hover:!text-primary [&>button]:h-full [&>button]:w-full [&>button]:cursor-pointer [&>button]:border-0 [&>button]:shadow-none" />

          {loading ? (
            <div className="flex-1 h-10 rounded-full bg-secondary/50 animate-pulse" />
          ) : user ? (
            <div className="flex flex-1 gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-10 rounded-full font-bold border-border cursor-pointer"
                onClick={onClose}
                asChild
              >
                <Link href="/account">{t("account")}</Link>
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="flex-1 h-10 rounded-full font-bold cursor-pointer"
                onClick={onSignOut}
                disabled={isSigningOut}
              >
                {isSigningOut ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("signingOut")}
                  </>
                ) : (
                  t("signOut")
                )}
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              className="flex-1 h-10 rounded-full bg-gradient-to-r from-primary to-accent text-white font-bold shadow-md cursor-pointer"
              onClick={onClose}
              asChild
            >
              <a href={signInHref}>{t("signIn")}</a>
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
