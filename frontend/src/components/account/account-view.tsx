"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AddressBook } from "@/components/account/address-book";
import { OrderHistory } from "@/components/account/order-history";
import { ProfileForm } from "@/components/account/profile-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProfile } from "@/hooks/use-profile";
import { useAuthSession } from "@/hooks/user-auth";
import type { AccountTab } from "@/components/account/account-tabs";


export function AccountView({ tab }: { tab: AccountTab }) {
  const t = useTranslations("account");
  const [current, setCurrent] = useState<AccountTab>(tab);
  const { data: session, isLoading: sessionLoading } = useAuthSession();
  const registered = Boolean(session?.isAuthenticated && !session.isGuest);
  const profile = useProfile();

  if (sessionLoading) return <Skeleton className="h-96 rounded-2xl" />;

  if (!registered) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border p-12 text-center">
        <p className="text-muted-foreground">{t("signInRequired")}</p>
        <Button asChild>
          <Link href={`/auth/signin?redirect=${encodeURIComponent(`/account?tab=${tab}`)}`}>
            {t("signIn")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <Tabs
      value={current}
      // The tab is mirrored in the URL so links (e.g. "my orders") and reloads
      // open it; replaceState avoids a server round trip on every switch.
      onValueChange={(value) => {
        setCurrent(value as AccountTab);
        window.history.replaceState(null, "", `/account?tab=${value}`);
      }}
      className="flex flex-col gap-6"
    >
      <TabsList>
        <TabsTrigger value="profile">{t("tabProfile")}</TabsTrigger>
        <TabsTrigger value="addresses">{t("tabAddresses")}</TabsTrigger>
        <TabsTrigger value="orders">{t("tabOrders")}</TabsTrigger>
      </TabsList>
      <TabsContent value="profile">
        {profile.isLoading ? (
          <Skeleton className="h-80 max-w-xl rounded-2xl" />
        ) : profile.data ? (
          <ProfileForm profile={profile.data} />
        ) : (
          <p className="text-muted-foreground">{t("loadError")}</p>
        )}
      </TabsContent>
      <TabsContent value="addresses">
        <AddressBook />
      </TabsContent>
      <TabsContent value="orders">
        <OrderHistory />
      </TabsContent>
    </Tabs>
  );
}
