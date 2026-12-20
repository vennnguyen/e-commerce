import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, Space_Grotesk } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import QueryProvider from "@/provider/query-provider";
import { LocaleDocumentLang } from "@/components/locale-document-lang";
import { Toaster } from "sonner";
import "./globals.css";

import { Header } from "@/components/header/header";
import { HideOnAdmin } from "@/components/footer/hide-on-admin";
import { SiteFooter } from "@/components/footer/site-footer";
import { DEFAULT_OG_IMAGE, SITE_NAME, siteUrl } from "@/lib/site";
import { i18nServer } from "@/services/i18n.server";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin", "vietnamese"],
  variable: "--font-space-grotesk",
});

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([
    getTranslations("layout"),
    getLocale(),
  ]);
  return {
    // Relative canonical/OG URLs resolve against the storefront origin.
    metadataBase: siteUrl(),
    title: { default: t("title"), template: `%s | ${SITE_NAME}` },
    description: t("description"),
    applicationName: SITE_NAME,
    openGraph: {
      siteName: SITE_NAME,
      type: "website",
      locale: locale === "en" ? "en_US" : "vi_VN",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE.url] },
  };
}

async function RootLayoutIntl({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [locale, messages, locales] = await Promise.all([
    getLocale(),
    getMessages(),
    i18nServer.locales(),
  ]);
  const languages = locales.map(({ code, name, nativeName }) => ({
    code,
    label: nativeName || name,
  }));

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <LocaleDocumentLang />
      <QueryProvider>
        <Header languages={languages} />
        {children}
        <HideOnAdmin>
          <SiteFooter />
        </HideOnAdmin>
        <Toaster position="bottom-right" richColors />
      </QueryProvider>
    </NextIntlClientProvider>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable}`}
    >
      <body className="font-sans antialiased">
        <Suspense fallback={null}>
          <RootLayoutIntl>{children}</RootLayoutIntl>
        </Suspense>
      </body>
    </html>
  );
}
