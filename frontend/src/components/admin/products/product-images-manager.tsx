"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  useDeleteProductImage,
  useUpdateProductImage,
  useUploadProductImages,
} from "@/hooks/use-admin-products";
import { toastApiError } from "@/lib/api/api-error";
import type { ProductImage as ProductImageRow } from "@/types/api.type";
import { ProductImage } from "@/components/product/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Section } from "./form-bits";

/** Same limits as the backend's ImageFilesInterceptor. */
const MAX_FILES = 10;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = ["image/jpeg", "image/png", "image/gif", "image/webp"];

export function ProductImagesManager({
  productId,
  images,
}: {
  productId: string;
  images: ProductImageRow[];
}) {
  const t = useTranslations("admin.productImages");
  const inputRef = useRef<HTMLInputElement>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const upload = useUploadProductImages(productId);
  const update = useUpdateProductImage();
  const remove = useDeleteProductImage();

  const onFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (inputRef.current) inputRef.current.value = "";
    if (files.length === 0) return;

    if (files.length > MAX_FILES) {
      toast.error(t("tooMany", { max: MAX_FILES }));
      return;
    }
    const bad = files.find((f) => !ACCEPT.includes(f.type) || f.size > MAX_BYTES);
    if (bad) {
      toast.error(t("badFile", { name: bad.name }));
      return;
    }
    try {
      await upload.mutateAsync(files);
      toast.success(t("uploaded", { count: files.length }));
    } catch (error) {
      toastApiError(error, t("uploadFailed"));
    }
  };

  const run = async (id: string, action: () => Promise<unknown>, ok: string, fail: string) => {
    setBusyId(id);
    try {
      await action();
      toast.success(ok);
    } catch (error) {
      toastApiError(error, fail);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Section
      title={t("title")}
      description={t("description")}
      actions={
        <>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT.join(",")}
            multiple
            hidden
            onChange={(e) => void onFiles(e.target.files)}
            data-testid="image-input"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={upload.isPending}
          >
            {upload.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
            {upload.isPending ? t("uploading") : t("upload")}
          </Button>
        </>
      }
    >
      {images.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image, index) => (
            <li key={image.id} className="space-y-2 rounded-md border p-2">
              <div className="relative aspect-square overflow-hidden rounded bg-muted">
                <ProductImage
                  src={image.imageUrl}
                  alt={image.altText || t("imageAlt", { index: index + 1 })}
                  sizes="160px"
                />
                {image.isPrimary ? (
                  <Badge className="absolute left-1.5 top-1.5">{t("primary")}</Badge>
                ) : null}
              </div>
              <div className="flex justify-end gap-1">
                {!image.isPrimary ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    disabled={busyId !== null}
                    onClick={() =>
                      void run(
                        image.id,
                        () => update.mutateAsync({ id: image.id, isPrimary: true }),
                        t("primarySet"),
                        t("updateFailed"),
                      )
                    }
                    aria-label={t("makePrimary", { index: index + 1 })}
                    title={t("makePrimary", { index: index + 1 })}
                  >
                    <Star className="h-4 w-4" />
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  disabled={busyId !== null}
                  onClick={() => setToDelete(image.id)}
                  aria-label={t("delete", { index: index + 1 })}
                  title={t("delete", { index: index + 1 })}
                >
                  {busyId === image.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4 text-destructive" />
                  )}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <AlertDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                const id = toDelete;
                setToDelete(null);
                if (id) {
                  void run(id, () => remove.mutateAsync(id), t("deleted"), t("deleteFailed"));
                }
              }}
            >
              {t("confirmDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  );
}
