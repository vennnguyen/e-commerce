"use client";

import { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUpdateProfile } from "@/hooks/use-profile";
import { mutationErrorToast } from "@/lib/api/api-error";
import type { Gender, Profile } from "@/types/api.type";

const VN_PHONE = /^(0|\+84)\d{9,10}$/;
const NO_GENDER = "none";

type FormValues = {
  name: string;
  phone: string;
  gender: Gender | typeof NO_GENDER;
  birthday: string;
};

export function ProfileForm({ profile }: { profile: Profile }) {
  const t = useTranslations("account");
  const update = useUpdateProfile();
  const today = new Date().toISOString().slice(0, 10);

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t("errName")).max(100),
        phone: z
          .string()
          .trim()
          .refine((v) => v === "" || VN_PHONE.test(v), t("errPhone")),
        gender: z.enum(["male", "female", "other", NO_GENDER]),
        birthday: z
          .string()
          .refine((v) => v === "" || v <= today, t("errBirthday")),
      }),
    [t, today],
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: profile.name,
      phone: profile.phone ?? "",
      gender: profile.gender ?? NO_GENDER,
      birthday: profile.birthday ?? "",
    },
  });

  return (
    <form
      noValidate
      className="flex max-w-xl flex-col gap-4"
      onSubmit={handleSubmit((values) =>
        update.mutate(
          {
            name: values.name.trim(),
            phone: values.phone.trim() || null,
            gender: values.gender === NO_GENDER ? null : values.gender,
            birthday: values.birthday || null,
          },
          {
            onSuccess: (saved) => {
              reset({
                name: saved.name,
                phone: saved.phone ?? "",
                gender: saved.gender ?? NO_GENDER,
                birthday: saved.birthday ?? "",
              });
              toast.success(t("profileSaved"));
            },
            onError: mutationErrorToast(t("saveError")),
          },
        ),
      )}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-email">{t("email")}</Label>
        <Input id="profile-email" value={profile.email} disabled readOnly />
        {!profile.emailVerified && (
          <p className="text-xs text-amber-700 dark:text-amber-400">{t("emailNotVerified")}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-name">{t("name")}</Label>
        <Input id="profile-name" autoComplete="name" {...register("name")} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-phone">{t("phone")}</Label>
        <Input id="profile-phone" type="tel" autoComplete="tel" {...register("phone")} />
        {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="profile-gender">{t("gender")}</Label>
          <Controller
            control={control}
            name="gender"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="profile-gender" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_GENDER}>{t("genderPlaceholder")}</SelectItem>
                  <SelectItem value="male">{t("genderMale")}</SelectItem>
                  <SelectItem value="female">{t("genderFemale")}</SelectItem>
                  <SelectItem value="other">{t("genderOther")}</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="profile-birthday">{t("birthday")}</Label>
          <Input id="profile-birthday" type="date" max={today} {...register("birthday")} />
          {errors.birthday && (
            <p className="text-xs text-destructive">{errors.birthday.message}</p>
          )}
        </div>
      </div>

      <div>
        <Button type="submit" disabled={update.isPending || !isDirty}>
          {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {update.isPending ? t("saving") : t("saveProfile")}
        </Button>
      </div>
    </form>
  );
}
