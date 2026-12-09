"use client";

import { useTranslations } from "next-intl";
import { PeriodPills, type PeriodRange } from "@masafa/ui";
import { lastMonth, thisMonth, thisWeek } from "@masafa/utils";

/** فلتر الفترة الموحد (هذا الأسبوع / هذا الشهر / الشهر الماضي / مخصص) كما في التصميم */
export function PeriodFilter({ value, onChange, week = false }: { value: PeriodRange; onChange: (r: PeriodRange) => void; week?: boolean }) {
  const t = useTranslations("common");
  const options = [
    ...(week ? [{ key: "week", label: t("period.thisWeek"), range: () => thisWeek() }] : []),
    { key: "month", label: t("period.thisMonth"), range: () => thisMonth() },
    { key: "last", label: t("period.lastMonth"), range: () => lastMonth() },
  ];
  return (
    <PeriodPills
      options={options}
      value={value}
      onChange={onChange}
      label={t("period.label")}
      customLabel={t("period.custom")}
      fromLabel={t("from")}
      toLabel={t("to")}
    />
  );
}
