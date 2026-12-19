"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { AddressBook } from "@/components/account/address-book";
import { FavoriteList } from "@/components/account/favorite-list";
import { OrderHistory } from "@/components/account/order-history";
import { ProfileForm } from "@/components/account/profile-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProfile } from "@/hooks/use-profile";
import { useAuthSession } from "@/hooks/user-auth";
import { parseAccountTab } from "@/components/account/account-tabs";

export function AccountView() {
  const t = useTranslations("account");
  // The URL holds the tab, so reloads and links (e.g. "my orders") open it.
  const tab = parseAccountTab(useSearchParams().get("tab"));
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
      value={tab}
      // replaceState avoids a server round trip on every switch.
      onValueChange={(value) =>
        window.history.replaceState(null, "", `/account?tab=${value}`)
      }
      className="flex flex-col gap-6"
    >
      <TabsList className="max-w-full justify-start overflow-x-auto">
        <TabsTrigger value="profile">{t("tabProfile")}</TabsTrigger>
        <TabsTrigger value="addresses">{t("tabAddresses")}</TabsTrigger>
        <TabsTrigger value="orders">{t("tabOrders")}</TabsTrigger>
        <TabsTrigger value="favorites">{t("tabFavorites")}</TabsTrigger>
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
      <TabsContent value="favorites">
        <FavoriteList />
      </TabsContent>
    </Tabs>
  );
}
