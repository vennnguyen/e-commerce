"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, CreditCard, LayoutDashboard, FolderTree, Languages, Package, ReceiptText, Star, TicketPercent } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", key: "dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", key: "orders", icon: ReceiptText },
  { href: "/admin/payments", key: "payments", icon: CreditCard },
  { href: "/admin/products", key: "products", icon: Package },
  { href: "/admin/categories", key: "categories", icon: FolderTree },
  { href: "/admin/coupons", key: "coupons", icon: TicketPercent },
  { href: "/admin/reviews", key: "reviews", icon: Star },
  { href: "/admin/locales", key: "locales", icon: Languages },
] as const;

export function AdminSidebar({ userName }: { userName: string }) {
  const t = useTranslations("admin.nav");
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-14 shrink-0 flex-col border-r bg-background md:w-60">
      <div className="flex h-16 items-center gap-2.5 border-b px-3 md:px-5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foreground">
          <span className="text-sm font-bold text-background">M</span>
        </div>
        <span className="hidden font-bold md:inline">{t("brand")}</span>
      </div>

      <nav className="flex-1 space-y-1 p-2" aria-label={t("label")}>
        {NAV.map(({ href, key, icon: Icon }) => {
          // Every admin page is under /admin, so the dashboard matches only itself.
          const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              title={t(key)}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="hidden md:inline">{t(key)}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t p-2">
        <p className="hidden truncate px-3 text-xs text-muted-foreground md:block">
          {t("signedInAs", { name: userName })}
        </p>
        <Link
          href="/"
          title={t("backToStore")}
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span className="hidden md:inline">{t("backToStore")}</span>
        </Link>
      </div>
    </aside>
  );
}
