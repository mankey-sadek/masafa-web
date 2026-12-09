"use client";

import { AppShell, AvatarMenu, Badge, HeaderIconLink, HeaderSearch, type NavItem } from "@masafa/ui";
import { Bell, BarChart3, Bike, FileText, Flag, Gift, Globe, HelpCircle, Home, Image as ImageIcon, MapPin, Megaphone, Percent, ReceiptText, Shield, ShoppingBag, Tag, User, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { AdminSectionKey } from "./nav";
import { LogoutButton } from "./logout-button";

const ICONS: Record<AdminSectionKey, typeof Home> = {
  dashboard: Home, liveMap: MapPin, orders: ReceiptText, customers: User, drivers: Bike, merchants: ShoppingBag, pricing: Tag, zones: Globe,
  marketing: Gift, banners: ImageIcon, ads: Megaphone, offers: Percent, finance: Wallet, support: HelpCircle, reports: BarChart3, roles: Shield, audit: FileText, settings: Flag,
};

const SEARCHABLE = ["/customers", "/drivers", "/merchants"];

export function Shell({ nav, role, children }: { nav: (NavItem & { key: string })[]; role: string; children: ReactNode }) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const otherLocale = locale === "ar" ? "en" : "ar";
  const items = nav.map((i) => {
    const Icon = ICONS[i.key as AdminSectionKey];
    return { ...i, icon: Icon ? <Icon aria-hidden size={18} strokeWidth={1.8} /> : undefined };
  });

  return (
    <AppShell
      title={t("admin.title")}
      nav={items}
      activeHref={pathname}
      Link={Link}
      menuLabel={t("common.menu")}
      headerStart={
        <HeaderSearch
          label={t("common.search")}
          placeholder={t("common.searchPlaceholder")}
          onSearch={(q) => {
            // البحث يخص الصفحة الحالية لو بتدعمه (العملاء، المناديب)، وإلا يدور في الطلبات.
            const base = SEARCHABLE.find((p) => pathname.startsWith(p)) ?? "/orders";
            router.push(q ? `${base}?q=${encodeURIComponent(q)}` : base);
          }}
        />
      }
      headerEnd={
        <>
          {process.env.NEXT_PUBLIC_USE_MOCKS === "1" && <span className="hidden sm:inline-flex"><Badge tone="warning">{t("common.mockMode")}</Badge></span>}
          <Link href={pathname} locale={otherLocale} className="px-1 text-label font-medium text-muted hover:text-text">
            {t("common.language")}
          </Link>
          <HeaderIconLink href="/#alerts" label={t("common.alerts")} Link={Link}>
            <Bell aria-hidden size={18} strokeWidth={1.8} />
          </HeaderIconLink>
          <AvatarMenu initial={t("common.avatarInitial")} label={t("common.account")}>
            <span className="px-2 py-1 text-caption text-muted">{role === "ADMIN" || role === "SUPPORT" ? t(`admin.team.roles.${role}`) : role}</span>
            <LogoutButton />
          </AvatarMenu>
        </>
      }
    >
      {children}
    </AppShell>
  );
}
