import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ACCOUNT_TABS, type AccountTab } from "@/components/account/account-tabs";
import { AccountView } from "@/components/account/account-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("breadcrumb"), robots: { index: false } };
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations("account");
  const { tab } = await searchParams;
  const current: AccountTab =
    ACCOUNT_TABS.find((value) => value === tab) ?? "profile";

  return (
    <main className="container mx-auto px-4 py-8 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      {/* Remount when a link opens another tab of this page. */}
      <AccountView key={current} tab={current} />
    </main>
  );
}
