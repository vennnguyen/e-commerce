import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CreditCard, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { ContactList } from "@/components/support/contact-list";
import { FAQ_KEYS, INFO_PAGES, SUPPORT_SLUGS } from "@/components/support/support-pages";
import { jsonLd, SITE_NAME } from "@/lib/site";

const ICONS = {
  shipping: Truck,
  payment: CreditCard,
  returns: RotateCcw,
  warranty: ShieldCheck,
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("support");
  return {
    title: t("title"),
    description: t("intro", { name: SITE_NAME }),
    alternates: { canonical: "/support" },
  };
}

export default async function SupportPage() {
  const t = await getTranslations("support");
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_KEYS.map((key) => ({
      "@type": "Question",
      name: t(`faq.${key}.title`),
      acceptedAnswer: { "@type": "Answer", text: t(`faq.${key}.body`) },
    })),
  };

  return (
    <main className="container mx-auto max-w-5xl px-4 py-8 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
      />
      <h1 className="font-display text-3xl font-bold">{t("title")}</h1>
      <p className="mt-3 text-muted-foreground">{t("intro", { name: SITE_NAME })}</p>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SUPPORT_SLUGS.map((slug) => {
          const Icon = ICONS[slug];
          return (
            <li key={slug}>
              <Link
                href={INFO_PAGES[slug].path}
                className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 font-semibold transition-colors hover:border-primary hover:text-primary"
              >
                <Icon className="h-6 w-6 text-primary" aria-hidden />
                {t(`${slug}.title`)}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-12 grid items-start gap-8 lg:grid-cols-[1fr_320px]">
        <section>
          <h2 className="mb-4 font-display text-xl font-bold">{t("faqTitle")}</h2>
          <div className="divide-y divide-border rounded-2xl border border-border bg-card px-5">
            {FAQ_KEYS.map((key) => (
              <details key={key} className="py-4">
                <summary className="cursor-pointer font-medium hover:text-primary">
                  {t(`faq.${key}.title`)}
                </summary>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {t(`faq.${key}.body`)}
                </p>
              </details>
            ))}
          </div>
        </section>
        <aside className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 font-display text-lg font-bold">{t("contactTitle")}</h2>
          <ContactList linkClassName="font-semibold text-primary hover:underline" />
        </aside>
      </div>
    </main>
  );
}
