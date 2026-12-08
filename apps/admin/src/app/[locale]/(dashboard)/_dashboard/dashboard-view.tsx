"use client";

import { unwrap, type DayPoint, type ServiceKpi } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { BarList, Card, CardTitle, DateRange, ErrorState, LoadingState, StatCard } from "@masafa/ui";
import { formatMoney, lastDays } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useNumberFormat } from "@/lib/labels";
import { adminMocks } from "@/lib/mocks";

interface Dashboard {
  orders: ServiceKpi;
  rides: ServiceKpi;
  parcels: ServiceKpi;
  activeDriversNow: number;
  series: DayPoint[];
}

export function DashboardView() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const { num, pct } = useNumberFormat(locale);
  const [range, setRange] = useState(() => lastDays(7));

  const q = useQuery({
    queryKey: ["admin", "dashboard", range, mock],
    queryFn: async (): Promise<Dashboard> =>
      mock ? adminMocks.dashboard(range.from, range.to) : (unwrap(await api.GET("/admin/dashboard", { params: { query: range } })) as Dashboard),
    placeholderData: keepPreviousData,
  });

  const money = (v?: number) => formatMoney(v ?? 0, locale);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-h1 font-bold">{t("admin.nav.dashboard")}</h1>
        <DateRange from={range.from} to={range.to} onChange={setRange} labels={{ from: t("common.from"), to: t("common.to") }} />
      </div>
      {q.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : q.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => q.refetch()} error={q.error} />
      ) : (
        <>
          <div className="ms-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t("admin.kpi.gmv")} value={money(q.data.orders.gmv! + q.data.rides.gmv! + q.data.parcels.gmv!)} />
            <StatCard label={t("admin.kpi.commission")} value={money(q.data.orders.commission! + q.data.rides.commission! + q.data.parcels.commission!)} />
            <StatCard label={t("admin.kpi.service.orders")} value={num(q.data.orders.count)} />
            <StatCard label={t("admin.kpi.activeDriversNow")} value={num(q.data.activeDriversNow)} />
          </div>
          <div className="ms-stagger grid grid-cols-1 gap-4 lg:grid-cols-3">
            {(["orders", "rides", "parcels"] as const).map((k) => {
              const s = q.data[k];
              return (
                <Card key={k} className="flex flex-col gap-3">
                  <CardTitle>{t(`admin.kpi.service.${k}`)}</CardTitle>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-body">
                    <dt className="text-muted">{t("admin.kpi.count")}</dt>
                    <dd className="tabular-nums">{num(s.count)}</dd>
                    <dt className="text-muted">{t("admin.kpi.completed")}</dt>
                    <dd className="tabular-nums">{num(s.completed)}</dd>
                    <dt className="text-muted">{t("admin.kpi.cancellationRate")}</dt>
                    <dd className="tabular-nums">{pct(s.cancellationRate)}</dd>
                    <dt className="text-muted">{t("admin.kpi.gmv")}</dt>
                    <dd className="tabular-nums">{money(s.gmv)}</dd>
                    <dt className="text-muted">{t("admin.kpi.commission")}</dt>
                    <dd className="tabular-nums">{money(s.commission)}</dd>
                    <dt className="text-muted">{t("admin.kpi.avgMinutes")}</dt>
                    <dd className="tabular-nums">{num(s.avgDeliveryMinutes)}</dd>
                  </dl>
                </Card>
              );
            })}
          </div>
          <Card className="flex flex-col gap-3">
            <CardTitle>{t("admin.kpi.daily")}</CardTitle>
            <BarList items={q.data.series.map((p) => ({ label: p.day ?? "", value: p.gmv ?? 0 }))} format={(v) => money(v)} />
          </Card>
        </>
      )}
    </div>
  );
}
