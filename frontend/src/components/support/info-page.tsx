import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { ContactList } from "@/components/support/contact-list";
import { INFO_PAGES, type InfoPageKey } from "@/components/support/support-pages";
import { SITE_NAME } from "@/lib/site";

export async function infoPageMetadata(page: InfoPageKey): Promise<Metadata> {
  const t = await getTranslations(`support.${page}`);
  return {
    title: t("title"),
    description: t("intro", { name: SITE_NAME }),
    alternates: { canonical: INFO_PAGES[page].path },
  };
}

/** A policy or guide: intro, titled sections, then how to reach the store. */
export async function InfoPage({ page }: { page: InfoPageKey }) {
  const [t, common] = await Promise.all([
    getTranslations(`support.${page}`),
    getTranslations("support"),
  ]);

  return (
    <main className="container mx-auto max-w-3xl px-4 py-8 lg:px-8">
      <nav
        aria-label="breadcrumb"
        className="mb-6 flex items-center gap-1 text-sm text-muted-foreground"
      >
        <Link href="/support" className="hover:text-primary">
          {common("title")}
        </Link>
        <ChevronRight className="h-4 w-4" aria-hidden />
        <span aria-current="page">{t("title")}</span>
      </nav>

      <h1 className="font-display text-3xl font-bold">{t("title")}</h1>
      <p className="mt-3 text-muted-foreground">{t("intro", { name: SITE_NAME })}</p>

      <div className="mt-8 flex flex-col gap-8">
        {INFO_PAGES[page].sections.map((section) => (
          <section key={section}>
            <h2 className="font-display text-xl font-bold">{t(`${section}.title`)}</h2>
            <p className="mt-2 whitespace-pre-line leading-relaxed">{t(`${section}.body`)}</p>
          </section>
        ))}
      </div>

      <section className="mt-10 rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-3 font-display text-lg font-bold">{common("contactTitle")}</h2>
        <ContactList linkClassName="font-semibold text-primary hover:underline" />
      </section>
    </main>
  );
}
