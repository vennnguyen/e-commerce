import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AccountView } from "@/components/account/account-view";
import { Skeleton } from "@/components/ui/skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("breadcrumb"), robots: { index: false } };
}

export default async function AccountPage() {
  const t = await getTranslations("account");

  return (
    <main className="container mx-auto px-4 py-8 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      {/* The tab is read from the URL, which is only known in the browser. */}
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <AccountView />
      </Suspense>
    </main>
  );
}
