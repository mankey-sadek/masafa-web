"use client";

import { Badge, Card, CardTitle } from "@masafa/ui";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { DeliveryCommission } from "../finance/finance-view";

const ELSEWHERE = [
  { key: "pricing", href: "/pricing" },
  { key: "zones", href: "/zones" },
  { key: "roles", href: "/roles" },
  { key: "marketing", href: "/marketing" },
] as const;

/** الإعدادات: إعدادات المنصة المتاحة من الخادم اليوم (عمولة التوصيل)، وحسابك، وروابط لباقي الإعدادات. */
export function SettingsView({ role }: { role: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const mock = process.env.NEXT_PUBLIC_USE_MOCKS === "1";
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("admin.nav.settings")}</h1>
      <section className="flex flex-col gap-3" aria-labelledby="platform-settings">
        <h2 id="platform-settings" className="text-h2 font-bold">{t("admin.settings.platform")}</h2>
        <DeliveryCommission />
      </section>
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("admin.settings.account")}</CardTitle>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body">
            <dt className="text-muted">{t("admin.settings.role")}</dt>
            <dd><Badge tone="neutral">{role ? (role === "ADMIN" || role === "SUPPORT" ? t(`admin.team.roles.${role}`) : role) : "—"}</Badge></dd>
            <dt className="text-muted">{t("admin.settings.language")}</dt>
            <dd className="flex gap-3">
              <Link href={pathname} locale="ar" aria-current={locale === "ar" ? "true" : undefined} className="font-semibold text-link aria-[current=true]:text-text">العربية</Link>
              <Link href={pathname} locale="en" aria-current={locale === "en" ? "true" : undefined} className="font-semibold text-link aria-[current=true]:text-text">English</Link>
            </dd>
            <dt className="text-muted">{t("admin.settings.environment")}</dt>
            <dd>{mock ? <Badge tone="warning">{t("common.mockMode")}</Badge> : <Badge tone="success">{t("admin.settings.live")}</Badge>}</dd>
          </dl>
        </Card>
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("admin.settings.elsewhere")}</CardTitle>
          <ul className="flex flex-col gap-2">
            {ELSEWHERE.map((s) => (
              <li key={s.key}>
                <Link href={s.href} className="flex flex-col rounded-[12px] p-2 hover:bg-white/60">
                  <span className="font-semibold text-link">{t(`admin.nav.${s.key}`)}</span>
                  <span className="text-label text-muted">{t(`admin.settings.hint.${s.key}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </div>
  );
}
