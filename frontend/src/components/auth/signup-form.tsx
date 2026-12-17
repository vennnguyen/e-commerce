"use client";
import React, { useMemo } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { SignUpDto } from "@/types/api.type";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "../ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSeparator,
} from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGoogleSignIn, useSignUp } from "@/hooks/user-auth";
import { SocialAuthButtons } from "./social-auth-buttons";
import { useTranslations } from "next-intl";

type SignUpFormValues = SignUpDto & { confirmPassword: string };
const PASSWORD_MIN = 8;
export function SignUpForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const t = useTranslations("auth.signUp");
  const tSignIn = useTranslations("auth.signIn");
  const tToast = useTranslations("auth.toast");
  const tv = useTranslations("validation");
  const signUpMutation = useSignUp({
    success: tToast("signUpSuccess"),
    error: tToast("signUpFailed"),
    verifyEmail: tToast("signUpSuccess"),
  });
  const { signInWithGoogle, isLoading: isGoogleLoading } = useGoogleSignIn({
    error: tToast("googleInitError"),
  });
  const signUpSchema = useMemo(
    () =>
      z
        .object({
          name: z.string().trim().min(2, tv("nameMin")),
          email: z.string().email(tv("invalidEmail")),
          // better-auth rejects passwords shorter than 8 by default.
          password: z
            .string()
            .min(PASSWORD_MIN, tv("passwordMin", { min: PASSWORD_MIN })),
          confirmPassword: z.string(),
        })
        .refine((data) => data.password === data.confirmPassword, {
          message: tv("passwordsNoMatch"),
          path: ["confirmPassword"],
        }),
    [tv],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });
  const onSubmit = async (data: SignUpFormValues) => {
    const { email, password, name } = data;
    await signUpMutation.mutateAsync({ email, password, name });
  };

  return (
    <div className={cn("flex flex-col gap-3", className)} {...props}>
      <Card className="overflow-hidden">
        <CardContent className="p-4 sm:p-5">
          <form onSubmit={handleSubmit(onSubmit)}>
            <FieldGroup className="gap-3">
              {/* Tiêu đề */}
              <div className="flex flex-col items-center gap-1 text-center">
                <h1 className="text-xl font-bold">{t("title")}</h1>

                <p className="text-xs text-muted-foreground text-balance">
                  {t("description")}
                </p>
              </div>

              {/* Họ tên */}
              <Field className="gap-1.5">
                <FieldLabel htmlFor="name" className="text-sm">
                  {t("fullName")}
                </FieldLabel>

                <Input
                  id="name"
                  type="text"
                  placeholder={t("fullNamePlaceholder")}
                  className="h-9 text-sm"
                  {...register("name")}
                  disabled={signUpMutation.isPending}
                />

                {errors.name && <FieldError>{errors.name.message}</FieldError>}
              </Field>

              {/* Email */}
              <Field className="gap-1.5">
                <FieldLabel htmlFor="email" className="text-sm">
                  {t("email")}
                </FieldLabel>

                <Input
                  id="email"
                  type="email"
                  placeholder={t("emailPlaceholder")}
                  className="h-9 text-sm"
                  {...register("email")}
                  disabled={signUpMutation.isPending}
                />

                {errors.email && (
                  <FieldError>{errors.email.message}</FieldError>
                )}
              </Field>

              {/* Mật khẩu */}
              <Field className="gap-1.5">
                <FieldLabel htmlFor="password" className="text-sm">
                  {t("password")}
                </FieldLabel>

                <Input
                  id="password"
                  type="password"
                  className="h-9 text-sm"
                  {...register("password")}
                  disabled={signUpMutation.isPending}
                />

                {errors.password && (
                  <FieldError>{errors.password.message}</FieldError>
                )}
              </Field>

              {/* Xác nhận mật khẩu */}
              <Field className="gap-1.5">
                <FieldLabel htmlFor="confirmPassword" className="text-sm">
                  {t("confirmPassword")}
                </FieldLabel>

                <Input
                  id="confirmPassword"
                  type="password"
                  className="h-9 text-sm"
                  {...register("confirmPassword")}
                  disabled={signUpMutation.isPending}
                />

                {errors.confirmPassword && (
                  <FieldError>{errors.confirmPassword.message}</FieldError>
                )}
              </Field>

              {/* Nút đăng ký */}
              <Field>
                <Button
                  type="submit"
                  className="h-9 w-full text-sm"
                  disabled={signUpMutation.isPending}
                >
                  {signUpMutation.isPending ? t("submitting") : t("submit")}
                </Button>
              </Field>

              <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
                {tSignIn("or")}
              </FieldSeparator>

              {/* Google */}
              <SocialAuthButtons
                onGoogleSignIn={() => signInWithGoogle()}
                isGoogleLoading={isGoogleLoading}
              />

              {/* Chuyển sang đăng nhập */}
              <FieldDescription className="text-center text-xs">
                {t("hasAccount")}{" "}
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
