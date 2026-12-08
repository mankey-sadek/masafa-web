"use client";

import { useTranslations } from "next-intl";

/** نصوص DataTable المشتركة */
export function useTableLabels() {
  const t = useTranslations("common");
  return {
    loading: t("loading"),
    empty: t("empty"),
    error: t("error"),
    retry: t("retry"),
    next: t("next"),
    previous: t("previous"),
    pageOf: (p: number, n?: number) => (n ? t("pageOf", { page: p, pages: n }) : t("page", { page: p })),
  };
}

/** مُنسِّق للأرقام والنسب حسب اللغة */
export function useNumberFormat(locale: string) {
  const tag = locale === "ar" ? "ar-EG" : "en-EG";
  const n = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 });
  const pct = new Intl.NumberFormat(tag, { style: "percent", maximumFractionDigits: 1 });
  return { num: (v: number | null | undefined) => (v == null ? "—" : n.format(v)), pct: (v: number | null | undefined) => (v == null ? "—" : pct.format(v)) };
}
