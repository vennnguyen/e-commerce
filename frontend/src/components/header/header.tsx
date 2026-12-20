"use client";

import { useState } from "react";
import { CartButton } from "@/components/header/header-cart-button";
import { FavoritesButton } from "@/components/header/header-favorites-button";
import { MobileMenu } from "@/components/header/header-mobile-menu";
import { NavLink } from "@/components/header/header-nav-link";
import { SearchBar } from "@/components/header/header-search-bar";
import { UserMenu } from "@/components/header/header-user-menu";
import { LanguageSwitcher, type Language } from "@/components/ui/language-switcher";
import { useCart } from "@/hooks/use-cart";
import { useFavoriteIds } from "@/hooks/use-favorites";
import { useCurrentUser, useSignOut } from "@/hooks/user-auth";
import { SITE_NAME } from "@/lib/site";
import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Header({ languages }: { languages: Language[] }) {
  const t = useTranslations("header");
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: user, isLoading: loading } = useCurrentUser();
  const { data: cart } = useCart();
  const { data: favoriteIds } = useFavoriteIds();

  const { mutate: signOut, isPending: isSigningOut } = useSignOut({
    success: t("signedOut"),
  });

  // The admin panel has its own sidebar.
  if (pathname.startsWith("/admin")) return null;

  const isProducts = pathname.startsWith("/product");

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 shadow-sm backdrop-blur-md transition-all duration-150 ease-out">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="flex h-16 w-full items-center justify-between gap-4 lg:h-[72px]">
          <div className="flex shrink-0 items-center justify-start lg:flex-1">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground">
                <span className="text-sm font-bold text-background">M</span>
              </div>
              <span className="text-base font-bold text-foreground">
                {SITE_NAME}
              </span>
            </Link>
          </div>

          <nav
            aria-label={t("mainNav")}
            className="hidden items-center justify-center gap-8 lg:flex"
          >
            <NavLink href="/" active={pathname === "/"}>
              {t("home")}
            </NavLink>
            <NavLink href="/product/catalog" active={isProducts}>
              {t("products")}
            </NavLink>
            <NavLink href="#support" active={false} isAnchor>
              {t("support")}
            </NavLink>
            <NavLink href="#contact" active={false} isAnchor>
              {t("contact")}
            </NavLink>
          </nav>

          <div className="flex items-center justify-end gap-3 lg:flex-1">
            <div className="hidden lg:block">
              <SearchBar shopUrl="" />
            </div>
            <div className="hidden sm:block">
              <FavoritesButton
                count={favoriteIds?.length ?? 0}
                label={t("favorites")}
              />
            </div>
            <CartButton
              href="/cart"
              active={pathname === "/cart"}
              count={cart?.totalQuantity ?? 0}
              label={t("cart")}
            />
            <div className="hidden lg:block">
              <LanguageSwitcher
                languages={languages}
                className="header-icon-btn h-10! w-10!"
              />
            </div>
            <div className="hidden sm:block">
              <UserMenu
                user={user ?? null}
                loading={loading}
                isSigningOut={isSigningOut}
                onSignOut={() => signOut()}
                signInHref="/auth/signin"
                shopCatalogHref="/product/catalog"
              />
            </div>
            <button
              type="button"
              className="header-icon-btn lg:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? t("closeMenu") : t("openMenu")}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <X className="h-[18px] w-[18px]" />
              ) : (
                <Menu className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>
        </div>
        <MobileMenu
          isOpen={menuOpen}
          onClose={() => setMenuOpen(false)}
          user={user ?? null}
          loading={loading}
          isSigningOut={isSigningOut}
          onSignOut={() => signOut()}
          shopCatalogHref="/product/catalog"
          signInHref="/auth/signin"
          shopUrl=""
          languages={languages}
        />
      </div>
    </header>
  );
}
