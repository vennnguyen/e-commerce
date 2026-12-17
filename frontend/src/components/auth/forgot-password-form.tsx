"use client";

import { useForgotPassword } from "@/hooks/user-auth";
import { ForgotPasswordDto } from "@/types/api.type";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import z from "zod";
import { Card, CardContent } from "../ui/card";
import { cn } from "@/lib/utils";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "../ui/field";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { useTranslations } from "next-intl";

export function ForgotPasswordForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const t = useTranslations("auth.forgotPassword");
  const tToast = useTranslations("auth.toast");
  const tv = useTranslations("validation");
  const forgotPasswordMutation = useForgotPassword({
    success: tToast("forgotPasswordSuccess"),
    error: tToast("forgotPasswordFailed"),
  });
  const forgotPasswordSchema = useMemo(
    () =>
      z.object({
        email: z.string().email(tv("invalidEmail")),
      }),
    [tv],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordDto>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (data: ForgotPasswordDto) => {
    await forgotPasswordMutation.mutateAsync(data);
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
                <FieldLabel htmlFor="email">{t("email")}</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  placeholder={t("emailPlaceholder")}
                  {...register("email")}
                  disabled={forgotPasswordMutation.isPending}
                />
                {errors.email && (
                  <FieldError>{errors.email.message}</FieldError>
                )}
              </Field>

              <Field>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={forgotPasswordMutation.isPending}
                >
                  {forgotPasswordMutation.isPending
                    ? t("submitting")
                    : t("submit")}
                </Button>
              </Field>

              <FieldDescription className="text-center">
                {t("rememberPassword")}{" "}
                <a
                  href="/auth/signin"
                  className="font-medium text-primary hover:underline"
                >
                  {t("signIn")}
                </a>
              </FieldDescription>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
