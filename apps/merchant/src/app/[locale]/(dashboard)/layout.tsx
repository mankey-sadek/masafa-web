import { can } from "@masafa/utils";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { merchantSections } from "@/components/nav";
import { Shell } from "@/components/shell";
import { redirect } from "@/i18n/navigation";
import { getCurrentStore } from "@/lib/session";

export default async function DashboardLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user, storeId } = await getCurrentStore();
  if (!user) redirect({ href: "/login", locale });

  const t = await getTranslations({ locale, namespace: "merchant.nav" });
  const nav = merchantSections.map((s) => ({ key: s.key, href: s.href, label: t(s.key), visible: can(user, s.permission) }));

  return (
    <Shell nav={nav} role={user?.role ?? ""} storeIds={user?.storeIds ?? []} storeId={storeId}>
      {children}
    </Shell>
  );
}
