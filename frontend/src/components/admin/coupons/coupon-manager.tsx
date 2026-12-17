"use client";

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  useAdminCoupons,
  useDeleteCoupon,
  useSaveCoupon,
} from "@/hooks/use-admin-catalog";
import { toastApiError } from "@/lib/api/api-error";
import { formatDateTime, formatVnd } from "@/lib/format";
import type { AdminCoupon, CouponDiscountType } from "@/types/api.type";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { describedBy, FormRow } from "@/components/admin/products/form-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

const PAGE_SIZE = 20;
/** Same rule as the backend's COUPON_CODE_PATTERN (before upper-casing). */
const CODE = /^[A-Za-z0-9_-]{3,50}$/;
const AMOUNT = /^\d{1,13}$/;
const PERCENT = /^\d{1,3}(\.\d{1,2})?$/;
const LIMIT = /^\d{1,9}$/;

type Status = "running" | "scheduled" | "expired" | "usedUp" | "off";

function couponStatus(coupon: AdminCoupon, now = Date.now()): Status {
  if (!coupon.isActive) return "off";
  if (new Date(coupon.validFrom).getTime() > now) return "scheduled";
  if (new Date(coupon.validUntil).getTime() < now) return "expired";
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return "usedUp";
  return "running";
}

const STATUS_VARIANT: Record<Status, "default" | "secondary" | "outline" | "destructive"> = {
  running: "default",
  scheduled: "secondary",
  expired: "outline",
  usedUp: "outline",
  off: "outline",
};

/** `<input type="datetime-local">` works in local time without a zone. */
function toLocalInput(value: string | Date): string {
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

type FormValues = {
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: string;
  minOrderAmount: string;
  maxDiscountAmount: string;
  usageLimit: string;
  usageLimitPerUser: string;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
};

function CouponDialog({
  coupon,
  onClose,
}: {
  /** null: new coupon. */
  coupon: AdminCoupon | null;
  onClose: () => void;
}) {
  const t = useTranslations("admin.coupons");
  const tc = useTranslations("admin.common");
  const save = useSaveCoupon();

  const schema = useMemo(() => {
    const optional = (pattern: RegExp, message: string) =>
      z.string().trim().refine((v) => v === "" || pattern.test(v), message);
    return z
      .object({
        code: z.string().trim().regex(CODE, t("errors.code")),
        description: z.string().max(500, t("errors.tooLong", { max: 500 })),
        discountType: z.enum(["percentage", "fixed_amount"]),
        discountValue: z.string().trim(),
        minOrderAmount: optional(AMOUNT, t("errors.amount")),
        maxDiscountAmount: optional(AMOUNT, t("errors.amount")),
        usageLimit: optional(LIMIT, t("errors.limit")),
        usageLimitPerUser: optional(LIMIT, t("errors.limit")),
        validFrom: z.string().min(1, t("errors.required")),
        validUntil: z.string().min(1, t("errors.required")),
        isActive: z.boolean(),
      })
      .superRefine((v, ctx) => {
        const value = Number(v.discountValue);
        if (v.discountType === "percentage") {
          if (!PERCENT.test(v.discountValue) || value <= 0 || value > 100) {
            ctx.addIssue({ code: "custom", path: ["discountValue"], message: t("errors.percent") });
          }
        } else if (!AMOUNT.test(v.discountValue) || value <= 0) {
          ctx.addIssue({ code: "custom", path: ["discountValue"], message: t("errors.amountPositive") });
        }
        if (v.maxDiscountAmount !== "" && Number(v.maxDiscountAmount) <= 0) {
          ctx.addIssue({ code: "custom", path: ["maxDiscountAmount"], message: t("errors.amountPositive") });
        }
        for (const key of ["usageLimit", "usageLimitPerUser"] as const) {
          if (v[key] !== "" && Number(v[key]) < 1) {
            ctx.addIssue({ code: "custom", path: [key], message: t("errors.limit") });
          }
        }
        if (v.validFrom && v.validUntil && new Date(v.validUntil) <= new Date(v.validFrom)) {
          ctx.addIssue({ code: "custom", path: ["validUntil"], message: t("errors.dates") });
        }
      });
  }, [t]);

  const now = new Date();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: coupon
      ? {
          code: coupon.code,
          description: coupon.description ?? "",
          discountType: coupon.discountType,
          discountValue: String(Number(coupon.discountValue)),
          minOrderAmount: String(Number(coupon.minOrderAmount)),
          maxDiscountAmount: coupon.maxDiscountAmount === null ? "" : String(Number(coupon.maxDiscountAmount)),
          usageLimit: coupon.usageLimit === null ? "" : String(coupon.usageLimit),
          usageLimitPerUser: coupon.usageLimitPerUser === null ? "" : String(coupon.usageLimitPerUser),
          validFrom: toLocalInput(coupon.validFrom),
          validUntil: toLocalInput(coupon.validUntil),
          isActive: coupon.isActive,
        }
      : {
          code: "",
          description: "",
          discountType: "percentage",
          discountValue: "",
          minOrderAmount: "",
          maxDiscountAmount: "",
          usageLimit: "",
          usageLimitPerUser: "1",
          validFrom: toLocalInput(now),
          validUntil: toLocalInput(new Date(now.getTime() + 30 * 24 * 3600 * 1000)),
          isActive: true,
        },
  });
  const discountType = useWatch({ control, name: "discountType" });

  const onSubmit = handleSubmit(async (v) => {
    const orNull = (text: string) => (text.trim() === "" ? null : Number(text));
    try {
      await save.mutateAsync({
        id: coupon?.id,
        input: {
          code: v.code.trim().toUpperCase(),
          description: v.description.trim() || null,
          discountType: v.discountType,
          discountValue: Number(v.discountValue),
          minOrderAmount: Number(v.minOrderAmount || 0),
          // A cap only means something for a percentage.
          maxDiscountAmount: v.discountType === "percentage" ? orNull(v.maxDiscountAmount) : null,
          usageLimit: orNull(v.usageLimit),
          usageLimitPerUser: orNull(v.usageLimitPerUser),
          validFrom: new Date(v.validFrom).toISOString(),
          validUntil: new Date(v.validUntil).toISOString(),
          isActive: v.isActive,
        },
      });
      toast.success(coupon ? t("saved") : t("created"));
      onClose();
    } catch (error) {
      toastApiError(error, t("saveFailed"));
    }
  });

  const field = (
    name: keyof FormValues,
    label: string,
    extra: { hint?: string; numeric?: boolean; type?: string; className?: string } = {},
  ) => {
    const id = `coupon-${name}`;
    const error = errors[name]?.message;
    return (
      <FormRow id={id} label={label} hint={extra.hint} error={error} className={extra.className}>
        <Input
          {...register(name)}
          {...describedBy(id, error)}
          type={extra.type}
          inputMode={extra.numeric ? "decimal" : undefined}
        />
      </FormRow>
    );
  };

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{coupon ? t("editTitle") : t("newTitle")}</DialogTitle>
        <DialogDescription>
          {coupon ? t("usedCount", { count: coupon.usedCount }) : t("dialogDescription")}
        </DialogDescription>
      </DialogHeader>
      <form id="coupon-form" onSubmit={(e) => void onSubmit(e)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <FormRow id="coupon-code" label={t("code")} hint={t("codeHint")} error={errors.code?.message}>
          <Input
            {...register("code")}
            {...describedBy("coupon-code", errors.code?.message)}
            className="font-mono uppercase placeholder:font-sans placeholder:normal-case"
            placeholder={t("codePlaceholder")}
          />
        </FormRow>
        {field("description", t("descriptionLabel"))}

        <Controller
          control={control}
          name="discountType"
          render={({ field: f }) => (
            <fieldset className="space-y-2 sm:col-span-2">
              <legend className="text-sm font-medium">{t("discountType")}</legend>
              <RadioGroup value={f.value} onValueChange={f.onChange} className="flex gap-6">
                {(["percentage", "fixed_amount"] as const).map((type) => (
                  <div key={type} className="flex items-center gap-2">
                    <RadioGroupItem value={type} id={`coupon-type-${type}`} />
                    <Label htmlFor={`coupon-type-${type}`}>{t(`types.${type}`)}</Label>
                  </div>
                ))}
              </RadioGroup>
            </fieldset>
          )}
        />
        {field("discountValue", discountType === "percentage" ? t("discountPercent") : t("discountAmount"), { numeric: true })}
        {discountType === "percentage"
          ? field("maxDiscountAmount", t("maxDiscountAmount"), { numeric: true, hint: t("maxDiscountHint") })
          : <div className="hidden sm:block" />}
        {field("minOrderAmount", t("minOrderAmount"), { numeric: true, hint: t("minOrderHint") })}
        <div />
        {field("usageLimit", t("usageLimit"), { numeric: true, hint: t("limitHint") })}
        {field("usageLimitPerUser", t("usageLimitPerUser"), { numeric: true, hint: t("limitHint") })}
        {field("validFrom", t("validFrom"), { type: "datetime-local" })}
        {field("validUntil", t("validUntil"), { type: "datetime-local" })}
        <Controller
          control={control}
          name="isActive"
          render={({ field: f }) => (
            <div className="flex items-center gap-3 sm:col-span-2">
              <Switch id="coupon-active" checked={f.value} onCheckedChange={f.onChange} />
              <Label htmlFor="coupon-active">{t("isActive")}</Label>
            </div>
          )}
        />
      </form>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tc("cancel")}
        </Button>
        <Button type="submit" form="coupon-form" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {coupon ? t("save") : t("create")}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

type ActiveFilter = "all" | "active" | "inactive";

export function CouponManager() {
  const t = useTranslations("admin.coupons");
  const tc = useTranslations("admin.common");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<ActiveFilter>("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminCoupon | null | undefined>(undefined);
  const [toDelete, setToDelete] = useState<AdminCoupon | null>(null);

  useEffect(() => {
    // Runs only when the text changes, so going back to page 1 is right.
    const timer = setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const { data, isLoading, isError, refetch, isFetching } = useAdminCoupons({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
    isActive: active === "all" ? undefined : active === "active",
  });
  const remove = useDeleteCoupon();

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success(t("deleted", { code: toDelete.code }));
    } catch (error) {
      toastApiError(error, t("deleteFailed"));
    } finally {
      setToDelete(null);
    }
  };

  const describeDiscount = (c: AdminCoupon) =>
    c.discountType === "percentage"
      ? c.maxDiscountAmount !== null
        ? t("percentOffCapped", { value: Number(c.discountValue), max: formatVnd(c.maxDiscountAmount) })
        : t("percentOff", { value: Number(c.discountValue) })
      : t("amountOff", { value: formatVnd(c.discountValue) });

  const coupons = data?.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="pl-9"
          />
        </div>
        <div role="tablist" aria-label={t("status")} className="inline-flex rounded-md border bg-background p-0.5">
          {(["all", "active", "inactive"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={active === value}
              onClick={() => {
                setActive(value);
                setPage(1);
              }}
              className={
                active === value
                  ? "rounded px-3 py-1.5 text-sm font-medium bg-foreground text-background"
                  : "rounded px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
              }
            >
              {t(`filter.${value}`)}
            </button>
          ))}
        </div>
        <Button onClick={() => setEditing(null)}>
          <Plus className="h-4 w-4" />
          {t("new")}
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-background">
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow>
              <TableHead>{t("columns.code")}</TableHead>
              <TableHead>{t("columns.discount")}</TableHead>
              <TableHead>{t("columns.conditions")}</TableHead>
              <TableHead className="text-right">{t("columns.usage")}</TableHead>
              <TableHead>{t("columns.validity")}</TableHead>
              <TableHead className="w-24 text-right">
                <span className="sr-only">{tc("actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 4 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-10 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <p className="mb-3 text-sm text-muted-foreground">{tc("loadFailed")}</p>
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    {tc("retry")}
                  </Button>
                </TableCell>
              </TableRow>
            ) : coupons.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  {search || active !== "all" ? t("noMatches") : t("empty")}
                </TableCell>
              </TableRow>
            ) : (
              coupons.map((coupon) => {
                const status = couponStatus(coupon);
                return (
                  <TableRow key={coupon.id}>
                    <TableCell>
                      <span className="font-mono font-semibold">{coupon.code}</span>
                      {coupon.description ? (
                        <p className="line-clamp-1 max-w-64 text-xs text-muted-foreground">{coupon.description}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm">{describeDiscount(coupon)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {Number(coupon.minOrderAmount) > 0
                        ? t("minOrder", { value: formatVnd(coupon.minOrderAmount) })
                        : t("noMinOrder")}
                      {coupon.usageLimitPerUser !== null ? (
                        <p>{t("perUser", { count: coupon.usageLimitPerUser })}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      {coupon.usageLimit !== null
                        ? `${coupon.usedCount}/${coupon.usageLimit}`
                        : t("usedUnlimited", { count: coupon.usedCount })}
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant={STATUS_VARIANT[status]} className="mb-1">
                        {t(`statuses.${status}`)}
                      </Badge>
                      <p className="text-muted-foreground">
                        {formatDateTime(coupon.validFrom)} – {formatDateTime(coupon.validUntil)}
                      </p>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEditing(coupon)}
                          aria-label={t("editNamed", { code: coupon.code })}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setToDelete(coupon)}
                          aria-label={t("deleteNamed", { code: coupon.code })}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {data ? (
        <AdminPagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />
      ) : null}

      <Dialog open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)}>
        {editing !== undefined ? (
          <CouponDialog key={editing?.id ?? "new"} coupon={editing} onClose={() => setEditing(undefined)} />
        ) : null}
      </Dialog>

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteDescription", { code: toDelete?.code ?? "" })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              disabled={remove.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {tc("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
