import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CreditCard, Headphones, ShieldCheck, Truck } from "lucide-react";
import { SITE_NAME } from "@/lib/site";
import { catalogServer } from "@/services/catalog.server";
import type { CatalogCategory } from "@/types/api.type";

async function topCategories(): Promise<CatalogCategory[]> {
  try {
    const categories = await catalogServer.categories();
    return categories.filter((category) => !category.parentId).slice(0, 6);
  } catch {
    // The footer must not take the page down with it.
    return [];
  }
}

const TRUST = [
  { icon: Truck, title: "fastShipping", detail: "nationwide" },
  { icon: ShieldCheck, title: "genuineWarranty", detail: "warrantyPeriod" },
  { icon: CreditCard, title: "diversePayment", detail: "paymentMethods" },
  { icon: Headphones, title: "support247", detail: "alwaysReady" },
] as const;

const SUPPORT = ["helpCenter", "warranty", "returns", "payment", "shipping"] as const;

/** Store footer, server-rendered (no client JS). `#support`/`#contact` are header anchors. */
export async function SiteFooter() {
  const [t, categories] = await Promise.all([
    getTranslations("footer"),
    topCategories(),
  ]);

  return (
    <footer className="bg-neutral-950 text-neutral-400">
      <div className="container mx-auto px-4 py-16 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="mb-4 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
                M
              </span>
              <span className="text-lg font-bold text-white">{SITE_NAME}</span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed">{t("brandDesc")}</p>
          </div>

          <nav aria-labelledby="footer-products">
            <h2 id="footer-products" className="mb-4 font-semibold text-white">
              {t("productsTitle")}
            </h2>
            <ul className="space-y-2.5 text-sm">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/product/catalog?category=${category.id}`}
                    className="transition-colors hover:text-white"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div id="support" className="scroll-mt-24">
            <h2 className="mb-4 font-semibold text-white">{t("supportTitle")}</h2>
            <ul className="space-y-2.5 text-sm">
              {SUPPORT.map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          </div>

          <address id="contact" className="scroll-mt-24 not-italic">
            <h2 className="mb-4 font-semibold text-white">{t("contactTitle")}</h2>
            <ul className="space-y-2.5 text-sm">
              <li>{t("hotline")}</li>
              <li>{t("email")}</li>
              <li>{t("address")}</li>
            </ul>
          </address>
        </div>

        <ul className="mt-12 grid gap-6 border-y border-white/10 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map(({ icon: Icon, title, detail }) => (
            <li key={title} className="flex items-center gap-3">
              <Icon className="h-6 w-6 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="block text-sm font-semibold text-white">{t(title)}</span>
                <span className="block text-xs">{t(detail)}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col justify-between gap-4 text-sm sm:flex-row">
          <p>{t("copyright", { year: new Date().getFullYear(), brand: SITE_NAME })}</p>
          <ul className="flex gap-6">
            <li>{t("terms")}</li>
            <li>{t("privacy")}</li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
