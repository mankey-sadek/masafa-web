import { can } from "@masafa/utils";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { adminSections } from "@/components/nav";
import { Shell } from "@/components/shell";
import { redirect } from "@/i18n/navigation";
import { getSessionUser } from "@/lib/session";

export default async function DashboardLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user) redirect({ href: "/login", locale });

  const t = await getTranslations({ locale, namespace: "admin.nav" });
  const nav = adminSections.map((s) => ({ key: s.key, href: s.href, label: t(s.key), visible: can(user, s.permission) }));

  return <Shell nav={nav} role={user?.role ?? ""}>{children}</Shell>;
}
