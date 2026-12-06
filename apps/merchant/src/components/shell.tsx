"use client";

import { AppShell, Button, type NavItem } from "@masafa/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";

export function Shell({ nav, children }: { nav: NavItem[]; children: ReactNode }) {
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
          <Link href={pathname} locale={otherLocale} className="text-sm font-medium text-muted hover:text-text">
            {t("common.language")}
          </Link>
          <Button variant="ghost" size="sm">
            {t("common.logout")}
          </Button>
        </>
      }
    >
      {children}
    </AppShell>
  );
}
