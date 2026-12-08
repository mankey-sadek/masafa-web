"use client";

import { AppShell, Badge, type NavItem } from "@masafa/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { LogoutButton } from "./logout-button";
import { StoreSwitcher } from "./store-switcher";

export function Shell({ nav, storeIds, storeId, children }: { nav: NavItem[]; storeIds: string[]; storeId?: string; children: ReactNode }) {
  const t = useTranslations();
  const pathname = usePathname();
  const locale = useLocale();
  const otherLocale = locale === "ar" ? "en" : "ar";

  return (
    <AppShell
      title={t("merchant.title")}
      nav={nav}
      activeHref={pathname}
      Link={Link}
      menuLabel={t("common.menu")}
      headerEnd={
        <>
          <StoreSwitcher storeIds={storeIds} storeId={storeId} />
          <Link href={pathname} locale={otherLocale} className="text-sm font-medium text-muted hover:text-text">
            {t("common.language")}
          </Link>
          {process.env.NEXT_PUBLIC_USE_MOCKS === "1" && <span className="hidden sm:inline-flex"><Badge tone="warning">{t("common.mockMode")}</Badge></span>}
          <LogoutButton />
        </>
      }
    >
      {children}
    </AppShell>
  );
}
