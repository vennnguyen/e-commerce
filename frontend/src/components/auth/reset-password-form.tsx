"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useResetPassword } from "@/hooks/user-auth";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import z from "zod";
import { useTranslations } from "next-intl";

type ResetPasswordFormValues = {
  newPassword: string;
  confirmPassword: string;
};

interface ResetPasswordFormProps extends React.ComponentProps<"div"> {
  token: string;
}

export function ResetPasswordForm({
  className,
  token,
  ...props
}: ResetPasswordFormProps) {
  const t = useTranslations("auth.resetPassword");
  const tToast = useTranslations("auth.toast");
  const tv = useTranslations("validation");
  const resetPasswordMutation = useResetPassword({
    success: tToast("resetPasswordSuccess"),
    error: tToast("resetPasswordFailed"),
  });

  const resetPasswordSchema = useMemo(
    () =>
      z
        .object({
          newPassword: z
            .string()
            .min(8, tv("passwordMin", { min: 8 }))
            .regex(/[A-Z]/, tv("passwordUppercase"))
            .regex(/[0-9]/, tv("passwordDigit")),
          confirmPassword: z.string(),
        })
        .refine((data) => data.newPassword === data.confirmPassword, {
          message: tv("passwordsNoMatch"),
          path: ["confirmPassword"],
        }),
    [tv],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const onSubmit = async (data: ResetPasswordFormValues) => {
    await resetPasswordMutation.mutateAsync({
      token,
      newPassword: data.newPassword,
    });
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden">
        <CardContent className="p-6 md:p-8">
          <form onSubmit={handleSubmit(onSubmit)}>
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <h1 className="text-2xl font-bold">{t("title")}</h1>
                <p className="text-muted-foreground text-balance">
                  {t("description")}
                </p>
              </div>

              <Field>
                <FieldLabel htmlFor="newPassword">{t("newPassword")}</FieldLabel>
                <Input
                  id="newPassword"
                  type="password"
                  placeholder={t("newPasswordPlaceholder")}
                  {...register("newPassword")}
                  disabled={resetPasswordMutation.isPending}
                />
                {errors.newPassword && (
                  <FieldError>{errors.newPassword.message}</FieldError>
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="confirmPassword">
                  {t("confirmPassword")}
                </FieldLabel>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder={t("confirmPasswordPlaceholder")}
                  {...register("confirmPassword")}
                  disabled={resetPasswordMutation.isPending}
                />
                {errors.confirmPassword && (
                  <FieldError>{errors.confirmPassword.message}</FieldError>
                )}
              </Field>

              <Field>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={resetPasswordMutation.isPending}
                >
                  {resetPasswordMutation.isPending
                    ? t("submitting")
                    : t("submit")}
                </Button>
              </Field>

              <FieldDescription className="text-center">
                <a
                  href="/auth/signin"
                  className="font-medium text-primary hover:underline"
                >
                  {t("backToSignIn")}
                </a>
              </FieldDescription>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
