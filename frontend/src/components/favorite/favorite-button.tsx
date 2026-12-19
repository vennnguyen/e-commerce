"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Heart } from "lucide-react";
import { useFavoriteIds, useToggleFavorite } from "@/hooks/use-favorites";
import { useCurrentUser } from "@/hooks/user-auth";
import { toastApiError } from "@/lib/api/api-error";
import { cn } from "@/lib/utils";

/** Heart toggle. A guest is sent to sign in and comes back to this page. */
export function FavoriteButton({
  productId,
  productName,
  className,
}: {
  productId: string;
  productName: string;
  className?: string;
}) {
  const t = useTranslations("favorites");
  const router = useRouter();
  const { data: user, isLoading } = useCurrentUser();
  const { data: ids } = useFavoriteIds();
  const toggle = useToggleFavorite();
  const favorite = Boolean(user && ids?.includes(productId));

  const onClick = () => {
    // Not known yet whether this is a guest; the session answer is on its way.
    if (isLoading) return;
    if (!user) {
      const path = window.location.pathname + window.location.search;
      router.push(`/auth/signin?redirect=${encodeURIComponent(path)}`);
      return;
    }
    toggle.mutate(
      { productId, favorite: !favorite },
      { onError: (error) => toastApiError(error, t("toggleError")) },
    );
  };

  return (
    <button
      type="button"
      aria-pressed={favorite}
      aria-label={t("toggle", { name: productName })}
      title={favorite ? t("remove") : t("add")}
      onClick={onClick}
      className={cn(
        "flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-background/90 text-muted-foreground shadow-sm transition-colors hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        favorite && "text-destructive",
        className,
      )}
    >
      <Heart
        className={cn("h-4.5 w-4.5", favorite && "fill-current")}
        aria-hidden
      />
    </button>
  );
}
