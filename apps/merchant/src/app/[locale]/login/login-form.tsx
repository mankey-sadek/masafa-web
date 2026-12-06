"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input } from "@masafa/ui";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRouter } from "@/i18n/navigation";

export function LoginForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const schema = z.object({
    email: z.email({ error: t("invalidEmail") }),
    password: z.string().min(1, { error: t("passwordRequired") }),
  });
  type Values = z.infer<typeof schema>;

  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });

  // TODO: استدعاء POST /auth/admin/login عند جاهزية خدمة auth، والرمز يُحفظ في كوكي httpOnly من الخادم.
  const onSubmit = handleSubmit(async () => {
    router.push("/");
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <Input label={t("email")} type="email" autoComplete="email" dir="ltr" error={formState.errors.email?.message} {...register("email")} />
      <Input
        label={t("password")}
        type="password"
        autoComplete="current-password"
        dir="ltr"
        error={formState.errors.password?.message}
        {...register("password")}
      />
      <Button type="submit" disabled={formState.isSubmitting} className="mt-2">
        {t("submit")}
      </Button>
    </form>
  );
}
