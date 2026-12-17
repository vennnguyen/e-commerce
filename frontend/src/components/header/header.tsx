"use client";

import { CartButton } from "@/components/header/header-cart-button";
import { NavLink } from "@/components/header/header-nav-link";
import { UserMenu } from "@/components/header/header-user-menu";
import { useCart } from "@/hooks/use-cart";
import { useCurrentUser, useSignOut } from "@/hooks/user-auth";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Header() {
  const t = useTranslations("header");
  const pathname = usePathname();
  const { data: user, isLoading: loading } = useCurrentUser();
  const { data: cart } = useCart();

  const { mutate: signOut, isPending: isSigningOut } = useSignOut({
    success: "Đã đăng xuất",
  });

  // The admin panel has its own sidebar.
  if (pathname.startsWith("/admin")) return null;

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
                Mtiktech
              </span>
            </Link>
          </div>

          <nav className="hidden items-center justify-center gap-8 lg:flex">
            <NavLink href="/" active={false} isAnchor>
              Trang chủ
            </NavLink>
            <NavLink href="/product/catalog" active={false} isAnchor>
              Sản phẩm
            </NavLink>
          </nav>

          <div className="flex items-center justify-end gap-3 lg:flex-1">
            <CartButton
              href="/cart"
              active={pathname === "/cart"}
              count={cart?.totalQuantity ?? 0}
              label={t("cart")}
            />
            <UserMenu
              user={user ?? null}
              loading={loading}
              isSigningOut={isSigningOut}
              onSignOut={() => signOut()}
              signInHref="/auth/signin"
              shopCatalogHref="/product/catalog"
            />
          </div>
        </div>
      </div>
    </header>
  );
}
