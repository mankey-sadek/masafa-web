"use client";

import { unwrap, type DayPoint, type StoreReport } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, ColumnChart, ErrorState, LoadingState, PeriodPills, StatCard } from "@masafa/ui";
import { Upload } from "lucide-react";
import { addDays, formatMoney, lastDays } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

// sales في السلسلة اليومية جاية من backend PR 40 (قيمة الأصناف للمكتمل، تطابق sales في الملخص).
// لحد ما العقد يتزامن نرجع لـ gmv لو sales مش موجودة.
type Point = DayPoint & { sales?: number; completed?: number };
type TopItem = { productId?: string; name?: string; quantity?: number; sales?: number };
type Summary = StoreReport & { series?: Point[]; topItems?: TopItem[] | null };

async function mockSummary(from: string, to: string): Promise<Summary> {
  await new Promise((r) => setTimeout(r, 120));
  const series: Point[] = [];
  for (let d = from, i = 0; d <= to && i < 366; d = addDays(d, 1), i++) series.push({ day: d, count: 10 + (i % 7), gmv: 200_000 + ((i * 37_000) % 90_000), sales: 180_000 + ((i * 37_000) % 90_000) });
  return { topItems: [{ name: "كفتة نص كيلو", quantity: 182, sales: 3_620_000 }, { name: "فراخ مشوية", quantity: 141, sales: 2_410_000 }, { name: "ريش ضاني", quantity: 96, sales: 2_880_000 }, { name: "أرز بسمتي", quantity: 88, sales: 264_000 }, { name: "سلطة طحينة", quantity: 75, sales: 112_500 }], storeId: "mock-store", orders: 412, completed: 390, cancelled: 22, cancellationRate: 0.053, sales: 6_120_000, discounts: 0, commission: 734_400, net: 5_385_600, avgPrepMinutes: 14, series };
}

function downloadCsv(rows: (string | number)[][], filename: string) {
  const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** التصميم M04: آخر 7/30 يومًا أو مخصص، تصدير، 4 مؤشرات، والمبيعات اليومية أعمدة. */
export function SummaryView({ storeId }: { storeId: string }) {
  const t = useTranslations("merchant.reports");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [range, setRange] = useState(() => lastDays(7));
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { maximumFractionDigits: 1 });
  const pf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { style: "percent", maximumFractionDigits: 1 });
  const money = (v?: number) => formatMoney(v ?? 0, locale);

  const q = useQuery({
    queryKey: ["merchant", "summary", storeId, range, mock],
    queryFn: async (): Promise<Summary> =>
      mock ? mockSummary(range.from, range.to) : (unwrap(await api.GET("/merchant/reports/summary", { params: { query: { storeId, ...range } } })) as Summary),
    placeholderData: keepPreviousData,
  });
  const exportCsv = () => {
    const d = q.data;
    if (!d) return;
    downloadCsv(
      [[t("day"), t("orders"), t("sales")], ...(d.series ?? []).map((p) => [p.day ?? "", p.count ?? 0, ((p.sales ?? p.gmv ?? 0) / 100).toFixed(2)])],
      `sales-${range.from}-${range.to}.csv`,
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1 font-bold">{t("title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <PeriodPills
            options={[
              { key: "7", label: t("last7"), range: () => lastDays(7) },
              { key: "30", label: t("last30"), range: () => lastDays(30) },
            ]}
            value={range}
            onChange={setRange}
            label={c("period.label")}
            customLabel={c("period.custom")}
            fromLabel={c("from")}
            toLabel={c("to")}
          />
          <Button variant="outline" onClick={exportCsv} disabled={!q.data}>
            <Upload className="size-[18px]" aria-hidden />
            {t("exportExcel")}
          </Button>
        </div>
      </div>
      {q.isPending ? (
        <LoadingState label={c("loading")} />
      ) : q.isError ? (
        <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => q.refetch()} error={q.error} />
      ) : (
        <>
          <div className="ms-stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label={t("sales")} value={money(q.data.sales)} hint={t("afterDiscounts")} />
            <StatCard label={t("ordersCount")} value={nf.format(q.data.orders ?? 0)} hint={t("completedN", { n: nf.format(q.data.completed ?? 0) })} />
            <StatCard label={t("aov")} value={q.data.completed ? money(Math.round((q.data.sales ?? 0) / q.data.completed)) : "—"} hint={q.data.avgPrepMinutes != null ? `${t("avgPrep")}: ${t("minutes", { n: nf.format(q.data.avgPrepMinutes) })}` : undefined} />
            <StatCard label={t("rejectionRate")} value={pf.format(q.data.cancellationRate ?? 0)} hint={t("rejectionTarget")} />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card className="flex flex-col gap-3">
              <CardTitle>{t("dailySales")}</CardTitle>
              <ColumnChart points={(q.data.series ?? []).map((p) => ({ label: (p.day ?? "").slice(8), value: p.sales ?? p.gmv ?? 0 }))} highlightLast format={(v) => money(v)} />
            </Card>
            <Card className="flex flex-col gap-3">
              <CardTitle>{t("topItems")}</CardTitle>
              {q.data.topItems?.length ? (
                <ol className="flex flex-col">
                  {q.data.topItems.map((it, i) => (
                    <li key={it.productId ?? i} className="flex items-center justify-between gap-2 border-b border-border py-2.5 text-[14px] last:border-0">
                      <span>{nf.format(i + 1)}. {it.name}</span>
                      <span className="font-bold tabular-nums">{nf.format(it.quantity ?? 0)}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-6 text-center text-label text-muted">{q.data.topItems ? c("empty") : "—"}</p>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
