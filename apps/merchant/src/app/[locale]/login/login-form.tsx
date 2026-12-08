"use client";

import { OtpLoginForm } from "@masafa/api/react";
import { useRouter } from "@/i18n/navigation";

export function LoginForm() {
  const router = useRouter();
  return (
    <OtpLoginForm
      onSuccess={() => {
        router.replace("/");
        router.refresh();
      }}
    />
  );
}
