"use client";

import { unwrap, type DayPoint, type StoreReport } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { BarList, Card, CardTitle, DateRange, ErrorState, LoadingState, StatCard } from "@masafa/ui";
import { addDays, formatMoney, lastDays } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

// sales في السلسلة اليومية جاية من backend PR 40 (قيمة الأصناف للمكتمل، تطابق sales في الملخص).
// لحد ما العقد يتزامن نرجع لـ gmv لو sales مش موجودة.
type Point = DayPoint & { sales?: number; completed?: number };
type Summary = StoreReport & { series?: Point[] };

async function mockSummary(from: string, to: string): Promise<Summary> {
  await new Promise((r) => setTimeout(r, 120));
  const series: Point[] = [];
  for (let d = from, i = 0; d <= to && i < 366; d = addDays(d, 1), i++) series.push({ day: d, count: 10 + (i % 7), gmv: 200_000 + ((i * 37_000) % 90_000), sales: 180_000 + ((i * 37_000) % 90_000) });
  return { storeId: "mock-store", orders: 412, completed: 390, cancelled: 22, cancellationRate: 0.053, sales: 6_120_000, discounts: 0, commission: 734_400, net: 5_385_600, avgPrepMinutes: 14, series };
}

export function SummaryView({ storeId }: { storeId: string }) {
  const t = useTranslations("merchant.reports");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [range, setRange] = useState(() => lastDays(30));
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { maximumFractionDigits: 1 });
  const money = (v?: number) => formatMoney(v ?? 0, locale);

  const q = useQuery({
    queryKey: ["merchant", "summary", storeId, range, mock],
    queryFn: async (): Promise<Summary> =>
      mock ? mockSummary(range.from, range.to) : (unwrap(await api.GET("/merchant/reports/summary", { params: { query: { storeId, ...range } } })) as Summary),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="flex flex-col gap-6">
      <DateRange from={range.from} to={range.to} onChange={setRange} labels={{ from: c("from"), to: c("to") }} />
      {q.isPending ? (
        <LoadingState label={c("loading")} />
      ) : q.isError ? (
        <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => q.refetch()} error={q.error} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label={t("sales")} value={money(q.data.sales)} />
            <StatCard label={t("commission")} value={money(q.data.commission)} />
            <StatCard label={t("net")} value={money(q.data.net)} />
            <StatCard label={t("orders")} value={nf.format(q.data.orders ?? 0)} hint={`${t("completed")}: ${nf.format(q.data.completed ?? 0)} · ${t("cancelled")}: ${nf.format(q.data.cancelled ?? 0)}`} />
          </div>
          {q.data.avgPrepMinutes != null && (
            <p className="text-body text-muted">{t("avgPrep")}: {t("minutes", { n: nf.format(q.data.avgPrepMinutes) })}</p>
          )}
          {q.data.series && q.data.series.length > 0 && (
            <Card className="flex flex-col gap-3">
              <CardTitle>{t("daily")}</CardTitle>
              <BarList items={q.data.series.map((p) => ({ label: p.day ?? "", value: p.sales ?? p.gmv ?? 0 }))} format={(v) => money(v)} />
            </Card>
          )}
        </>
      )}
    </div>
  );
}
