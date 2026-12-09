"use client";

import { AppShell, AvatarMenu, Badge, HeaderIconLink, HeaderSearch, type NavItem } from "@masafa/ui";
import { BarChart3, Bell, CalendarCheck, Home, Percent, ReceiptText, ShoppingBag, User } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { LogoutButton } from "./logout-button";
import { StoreSwitcher } from "./store-switcher";

const ICONS: Record<string, typeof Home> = { orders: ReceiptText, menu: ShoppingBag, store: Home, promotions: Percent, staff: User, reports: BarChart3, statement: CalendarCheck };

export function Shell({ nav, role, storeIds, storeId, children }: { nav: (NavItem & { key: string })[]; role: string; storeIds: string[]; storeId?: string; children: ReactNode }) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const otherLocale = locale === "ar" ? "en" : "ar";
  const items = nav.map((i) => {
    const Icon = ICONS[i.key];
    return { ...i, icon: Icon ? <Icon aria-hidden size={18} strokeWidth={1.8} /> : undefined };
  });

  return (
    <AppShell
      title={t("merchant.title")}
      nav={items}
      activeHref={pathname}
      Link={Link}
      menuLabel={t("common.menu")}
      headerStart={
        <HeaderSearch
          label={t("common.search")}
          placeholder={t("common.searchPlaceholder")}
          onSearch={(q) => router.push(q ? `/?q=${encodeURIComponent(q)}` : "/")}
        />
      }
      headerEnd={
        <>
          <StoreSwitcher storeIds={storeIds} storeId={storeId} />
          {process.env.NEXT_PUBLIC_USE_MOCKS === "1" && <span className="hidden sm:inline-flex"><Badge tone="warning">{t("common.mockMode")}</Badge></span>}
          <Link href={pathname} locale={otherLocale} className="px-1 text-label font-medium text-muted hover:text-text">
            {t("common.language")}
          </Link>
          <HeaderIconLink href="/" label={t("common.alerts")} Link={Link}>
            <Bell aria-hidden size={18} strokeWidth={1.8} />
          </HeaderIconLink>
          <AvatarMenu initial={t("common.avatarInitial")} label={t("common.account")}>
            <span className="px-2 py-1 text-caption text-muted">{t.has(`merchant.staff.roles.${role}`) ? t(`merchant.staff.roles.${role}`) : role}</span>
            <Link href="/settings" className="flex min-h-touch items-center rounded-[10px] px-2 text-label font-medium hover:bg-black/5">{t("merchant.nav.settings")}</Link>
            <LogoutButton />
          </AvatarMenu>
        </>
      }
    >
      {children}
    </AppShell>
  );
}
