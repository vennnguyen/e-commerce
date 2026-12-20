import { Suspense } from "react";
import { SignInForm } from "@/components/auth/signin-form";
export default function SignInPage() {
  return (
    <div className="w-full max-w-sm md:max-w-4xl">
      <Suspense fallback={<div className="min-h-96" />}>
        <SignInForm />
      </Suspense>
    </div>
  );
}
