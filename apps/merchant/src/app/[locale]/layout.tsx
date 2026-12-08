import { dirOf } from "@masafa/i18n";
import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { routing } from "@/i18n/routing";
import { ApiProvider } from "@masafa/api/react";
import { QueryProvider } from "@/lib/query-provider";
import "../globals.css";

// خط الهوية: IBM Plex Sans Arabic للعربية والإنجليزية (tokens.json v0.3)
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--ms-font-plex", display: "swap" });

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "merchant" });
  const c = await getTranslations({ locale, namespace: "common" });
  return { title: { default: `${t("title")} · ${c("appName")}`, template: `%s · ${c("appName")}` } };
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} dir={dirOf(locale)} className={plex.variable}>
      <body className="antialiased">
        <NextIntlClientProvider>
          <ApiProvider loginPath={locale === routing.defaultLocale ? "/login" : `/${locale}/login`}>
            <QueryProvider>{children}</QueryProvider>
          </ApiProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
