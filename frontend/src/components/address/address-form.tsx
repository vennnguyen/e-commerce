"use client";

import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import z from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProvinces, useWards } from "@/hooks/use-locations";
import type { CreateAddressDto, ProfileAddress } from "@/types/api.type";

/** Same rule as the backend's VN_PHONE_PATTERN. */
const VN_PHONE = /^(0|\+84)\d{9,10}$/;

type FormValues = {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  provinceCode: string;
  wardCode: string;
  isDefault: boolean;
};

export function AddressForm({
  initial,
  submitting,
  onSubmit,
  onCancel,
  /** The first address is always the default, so the box is hidden then. */
  showDefaultToggle = true,
}: {
  initial?: ProfileAddress | null;
  submitting: boolean;
  onSubmit: (values: CreateAddressDto) => void;
  onCancel?: () => void;
  showDefaultToggle?: boolean;
}) {
  const t = useTranslations("address");

  const schema = useMemo(
    () =>
      z.object({
        fullName: z.string().trim().min(2, t("errName")).max(100),
        phone: z.string().trim().regex(VN_PHONE, t("errPhone")),
        addressLine1: z.string().trim().min(3, t("errLine1")).max(255),
        addressLine2: z.string().trim().max(255),
        provinceCode: z.string().min(1, t("errProvince")),
        wardCode: z.string().min(1, t("errWard")),
        isDefault: z.boolean(),
      }),
    [t],
  );

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: initial?.fullName ?? "",
      phone: initial?.phone ?? "",
      addressLine1: initial?.addressLine1 ?? "",
      addressLine2: initial?.addressLine2 ?? "",
      provinceCode: initial?.provinceCode ?? "",
      wardCode: initial?.wardCode ?? "",
      isDefault: initial?.isDefault ?? false,
    },
  });

  const provinceCode = useWatch({ control, name: "provinceCode" });
  const provinces = useProvinces();
  const wards = useWards(provinceCode || null);

  const field = (name: keyof FormValues, label: string, input: React.ReactNode) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`address-${name}`}>{label}</Label>
      {input}
      {errors[name] && (
        <p className="text-xs text-destructive">{errors[name]?.message}</p>
      )}
    </div>
  );

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        // The form can sit inside another form's dialog: keep the submit here.
        event.stopPropagation();
        void handleSubmit((values) =>
          onSubmit({
            fullName: values.fullName.trim(),
            phone: values.phone.trim(),
            addressLine1: values.addressLine1.trim(),
            addressLine2: values.addressLine2.trim() || null,
            provinceCode: values.provinceCode,
            wardCode: values.wardCode,
            ...(showDefaultToggle ? { isDefault: values.isDefault } : {}),
          }),
        )(event);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {field(
          "fullName",
          t("fullName"),
          <Input id="address-fullName" autoComplete="name" {...register("fullName")} />,
        )}
        {field(
          "phone",
          t("phone"),
          <Input
            id="address-phone"
            type="tel"
            autoComplete="tel"
            placeholder="0912345678"
            {...register("phone")}
          />,
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {field(
          "provinceCode",
          t("province"),
          <Controller
            control={control}
            name="provinceCode"
            render={({ field: f }) => (
              <Select
                value={f.value}
                onValueChange={(value) => {
                  f.onChange(value);
                  // Wards belong to one province.
                  setValue("wardCode", "");
                }}
              >
                <SelectTrigger id="address-provinceCode" className="w-full">
                  <SelectValue
                    placeholder={provinces.isLoading ? t("loading") : t("provincePlaceholder")}
                  />
                </SelectTrigger>
                <SelectContent>
                  {(provinces.data ?? []).map((p) => (
                    <SelectItem key={p.code} value={p.code}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />,
        )}
        {field(
          "wardCode",
          t("ward"),
          <Controller
            control={control}
            name="wardCode"
            render={({ field: f }) => (
              <Select
                value={f.value}
                onValueChange={f.onChange}
                disabled={!provinceCode}
              >
                <SelectTrigger id="address-wardCode" className="w-full">
                  <SelectValue
                    placeholder={
                      !provinceCode
                        ? t("wardNeedsProvince")
                        : wards.isLoading
                          ? t("loading")
                          : t("wardPlaceholder")
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {(wards.data ?? []).map((w) => (
                    <SelectItem key={w.code} value={w.code}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />,
        )}
      </div>

      {field(
        "addressLine1",
        t("line1"),
        <Input
          id="address-addressLine1"
          autoComplete="address-line1"
          placeholder={t("line1Placeholder")}
          {...register("addressLine1")}
        />,
      )}
      {field(
        "addressLine2",
        t("line2"),
        <Input id="address-addressLine2" autoComplete="address-line2" {...register("addressLine2")} />,
      )}

      {showDefaultToggle && !initial?.isDefault && (
        <Controller
          control={control}
          name="isDefault"
          render={({ field: f }) => (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={f.value}
                onCheckedChange={(checked) => f.onChange(checked === true)}
              />
              {t("makeDefault")}
            </label>
          )}
        />
      )}

      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>
            {t("cancel")}
          </Button>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
