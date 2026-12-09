"use client";

import { OtpLoginForm, type SupportContact } from "@masafa/api/react";
import { useRouter } from "@/i18n/navigation";

export function LoginForm({ support }: { support?: SupportContact | null }) {
  const router = useRouter();
  return (
    <OtpLoginForm
      support={support}
      onSuccess={() => {
        router.replace("/");
        router.refresh();
      }}
    />
  );
}
