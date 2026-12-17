"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AddressForm } from "@/components/address/address-form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAddresses,
  useCreateAddress,
  useRemoveAddress,
  useUpdateAddress,
} from "@/hooks/use-profile";
import { mutationErrorToast } from "@/lib/api/api-error";
import { formatAddress } from "@/lib/format";
import type { ProfileAddress } from "@/types/api.type";

export function AddressBook() {
  const t = useTranslations("account");
  const { data: addresses, isLoading } = useAddresses();
  const create = useCreateAddress();
  const update = useUpdateAddress();
  const remove = useRemoveAddress();
  // null: closed; "new": adding; an address: editing it.
  const [editing, setEditing] = useState<ProfileAddress | "new" | null>(null);

  if (isLoading) return <Skeleton className="h-40 rounded-2xl" />;
  const list = addresses ?? [];

  const onSaved = (message: string) => () => {
    setEditing(null);
    toast.success(message);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">{t("addressesTitle")}</h2>
        <Button type="button" size="sm" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" />
          {t("addAddress")}
        </Button>
      </div>

      {list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
          {t("noAddresses")}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((address) => (
            <li
              key={address.id}
              className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4"
            >
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {address.fullName}
                <span className="font-normal text-muted-foreground">· {address.phone}</span>
                {address.isDefault && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    {t("defaultBadge")}
                  </span>
                )}
              </p>
              <p className="text-sm text-muted-foreground">{formatAddress(address)}</p>
              {!address.provinceCode && (
                <p className="text-xs text-amber-700 dark:text-amber-400">{t("legacyAddress")}</p>
              )}
              <div className="mt-auto flex flex-wrap gap-1 pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(address)}>
                  <Pencil className="h-4 w-4" />
                  {t("editAddress")}
                </Button>
                {!address.isDefault && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={update.isPending}
                    onClick={() =>
                      update.mutate(
                        { id: address.id, input: { isDefault: true } },
                        {
                          onSuccess: () => toast.success(t("defaultSet")),
                          onError: mutationErrorToast(t("saveError")),
                        },
                      )
                    }
                  >
                    <Star className="h-4 w-4" />
                    {t("setDefault")}
                  </Button>
                )}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" className="text-destructive">
                      <Trash2 className="h-4 w-4" />
                      {t("deleteAddress")}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t("confirmDeleteTitle")}</AlertDialogTitle>
                      <AlertDialogDescription>{t("confirmDeleteDesc")}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() =>
                          remove.mutate(address.id, {
                            onSuccess: () => toast.success(t("addressDeleted")),
                            onError: mutationErrorToast(t("saveError")),
                          })
                        }
                      >
                        {t("deleteAddress")}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? t("addAddress") : t("editAddress")}</DialogTitle>
          </DialogHeader>
          {editing !== null && (
            <AddressForm
              key={editing === "new" ? "new" : editing.id}
              initial={editing === "new" ? null : editing}
              submitting={create.isPending || update.isPending}
              showDefaultToggle={editing !== "new" || list.length > 0}
              onCancel={() => setEditing(null)}
              onSubmit={(values) =>
                editing === "new"
                  ? create.mutate(values, {
                      onSuccess: onSaved(t("addressSaved")),
                      onError: mutationErrorToast(t("saveError")),
                    })
                  : update.mutate(
                      { id: editing.id, input: values },
                      {
                        onSuccess: onSaved(t("addressSaved")),
                        onError: mutationErrorToast(t("saveError")),
                      },
                    )
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
