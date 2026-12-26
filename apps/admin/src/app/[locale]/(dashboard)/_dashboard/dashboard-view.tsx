"use client";

import { ORDER_STATUS_TONE, unwrap, type CursorPage, type DayPoint, type OrderView, type ServiceKpi } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Card, CardTitle, ColumnChart, ErrorState, FilterPill, LoadingState, PageHeader, StatCard } from "@masafa/ui";
import { formatMoney, lastDays, orderRef } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { useNumberFormat } from "@/lib/labels";
import { adminMocks } from "@/lib/mocks";
import { fetchMockOrders } from "../orders/mock-orders";
import { NameCell } from "../reports/reports-view";
import { useAdminAlerts } from "@/components/alerts";

interface HourPoint { hour: number; count?: number; orders?: number }
interface Dashboard {
  orders: ServiceKpi;
  rides: ServiceKpi;
  parcels: ServiceKpi;
  activeDriversNow: number;
  series: DayPoint[];
  /** لليوم الواحد فقط (طلب للباك إند)؛ لو غاب نرسم الأيام. */
  hourly?: HourPoint[];
}
type Period = "1" | "7" | "30";
const SERVICES = ["orders", "rides", "parcels"] as const;

/** المؤشرات (التصميم 15): فترة سريعة، 4 مؤشرات، الطلبات حسب الساعة، تنبيهات تحتاج تدخلًا، وآخر الطلبات. */
export function DashboardView() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const { num } = useNumberFormat(locale);
  const [period, setPeriod] = useState<Period>("1");
  const range = lastDays(Number(period));

  const q = useQuery({
    queryKey: ["admin", "dashboard", range, mock],
    queryFn: async (): Promise<Dashboard> =>
      mock ? adminMocks.dashboard(range.from, range.to) : (unwrap(await api.GET("/admin/dashboard", { params: { query: range } })) as Dashboard),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  const today = period === "1";
  const sum = (k: keyof ServiceKpi) => (d: Dashboard) => SERVICES.reduce((a, s) => a + (Number(d[s][k]) || 0), 0);
  const avgMinutes = (d: Dashboard) => {
    const parts = SERVICES.map((s) => d[s]).filter((s) => s.avgDeliveryMinutes != null && (s.completed ?? 0) > 0);
    const n = parts.reduce((a, s) => a + (s.completed ?? 0), 0);
    return n ? parts.reduce((a, s) => a + s.avgDeliveryMinutes! * (s.completed ?? 0), 0) / n : null;
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("admin.nav.dashboard")}
        actions={
          <div role="group" aria-label={t("admin.kpi.period")} className="flex gap-2">
            {(["1", "7", "30"] as const).map((p) => (
              <FilterPill key={p} selected={period === p} onClick={() => setPeriod(p)}>
                {t(p === "1" ? "admin.kpi.today" : p === "7" ? "admin.kpi.days7" : "admin.kpi.days30")}
              </FilterPill>
            ))}
          </div>
        }
      />
      {q.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : q.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => q.refetch()} error={q.error} />
      ) : (
        <>
          <div className="ms-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t(today ? "admin.kpi.ordersToday" : "admin.kpi.jobs")} value={num(sum("count")(q.data))} hint={t("admin.kpi.jobsHint")} />
            <StatCard label={t("admin.kpi.activeDrivers")} value={num(q.data.activeDriversNow)} hint={t("admin.kpi.now")} />
            <StatCard
              label={t(today ? "admin.kpi.revenueToday" : "admin.kpi.revenue")}
              value={formatMoney(sum("platformRevenue")(q.data) || sum("commission")(q.data), locale)}
              hint={t("admin.kpi.revenueHint")}
            />
            <StatCard
              label={t("admin.kpi.avgDelivery")}
              value={avgMinutes(q.data) == null ? "—" : t("admin.kpi.minutesShort", { n: num(Math.round(avgMinutes(q.data)!)) })}
              hint={t("admin.kpi.avgDeliveryHint")}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card className="flex flex-col gap-3">
              <CardTitle>{t(today && q.data.hourly ? "admin.kpi.byHour" : "admin.kpi.byDay")}</CardTitle>
              <ColumnChart
                points={
                  today && q.data.hourly
                    ? twoHourly(q.data.hourly)
                    : q.data.series.map((d) => ({ label: (d.day ?? "").slice(8), value: d.count ?? 0 }))
                }
                highlightLast={!today || !q.data.hourly}
                highlight={today && q.data.hourly ? new Date().getHours() - (new Date().getHours() % 2) : undefined}
                format={num}
              />
            </Card>
            <Alerts />
          </div>
          <RecentOrders />
        </>
      )}
    </div>
  );
}

/** التصميم يجمع كل ساعتين في عمود (12 عمودًا). */
function twoHourly(hours: HourPoint[]) {
  return Array.from({ length: 12 }, (_, i) => ({
    label: String(i * 2),
    value: hours.filter((h) => h.hour === i * 2 || h.hour === i * 2 + 1).reduce((a, h) => a + (h.orders ?? h.count ?? 0), 0),
  }));
}

/** تنبيهات تحتاج تدخلًا (نفس مصدر جرس الإشعارات). */
function Alerts() {
  const t = useTranslations("admin.kpi");
  const { items, loading } = useAdminAlerts();
  const tone = { stalled: "danger", late: "danger", debt: "warning", review: "warning", ticket: "info", store: "neutral" } as const;
  const tag = { stalled: t("alertStalled"), late: t("alertLate"), debt: t("alertDebt"), review: t("alertReview"), ticket: t("alertSupport"), store: t("alertStore") };
  return (
    <Card id="alerts" className="flex flex-col gap-2" role="region" aria-label={t("alerts")}>
      <CardTitle>{t("alerts")}</CardTitle>
      {items.length === 0 ? (
        <p className="py-6 text-center text-label text-muted">{loading ? "…" : t("noAlerts")}</p>
      ) : (
        <ul className="flex flex-col">
          {items.slice(0, 6).map((r) => (
            <li key={r.id} className="border-b border-border last:border-0">
              <Link href={r.href} className="flex items-center gap-2 py-2.5 text-label hover:text-link">
                <Badge tone={tone[r.kind]}>{tag[r.kind]}</Badge>
                <span>{r.title}{r.kind === "store" || r.kind === "ticket" ? ` · ${r.sub}` : ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** آخر الطلبات: الطلب، الخدمة، العميل، المتجر، الحالة، منذ. */
function RecentOrders() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { num } = useNumberFormat(locale);
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "recent-orders", mock],
    refetchInterval: 30_000,
    queryFn: async (): Promise<CursorPage<OrderView>> =>
      mock ? fetchMockOrders({ limit: 5 }) : (unwrap(await api.GET("/admin/orders", { params: { query: { limit: 5 } } })) as unknown as CursorPage<OrderView>),
  });
  const ago = (iso: string) => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
    return m < 60 ? t("admin.kpi.minAgo", { n: num(m) }) : t("admin.kpi.hoursAgo", { n: num(Math.round(m / 60)) });
  };
  return (
    <Card className="overflow-x-auto p-2" role="region" aria-label={t("admin.kpi.recent")}>
      <table className="ms-zebra w-full text-body">
        <thead className="text-caption text-muted">
          <tr>
            {["order", "service", "customer", "store", "status", "since"].map((h) => (
              <th key={h} className="px-3 py-2 text-start font-medium">{t(`admin.kpi.col.${h}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(q.data?.items ?? []).map((o) => (
            <tr key={o.id}>
              <td className="px-3 py-2 font-bold" dir="ltr"><Link href={`/orders?q=${o.number}`}>{orderRef(o.number)}</Link></td>
              <td className="px-3 py-2">{t("admin.kpi.delivery")}</td>
              <td className="px-3 py-2"><NameCell kind="customer" id={o.customerId} /></td>
              <td className="px-3 py-2"><NameCell kind="store" id={o.storeId} /></td>
              <td className="px-3 py-2"><Badge tone={ORDER_STATUS_TONE[o.status]}>{t(`orders.status.${o.status}`)}</Badge></td>
              <td className="px-3 py-2 text-muted whitespace-nowrap">{ago(o.createdAt)}</td>
            </tr>
          ))}
          {q.isPending && <tr><td colSpan={6} className="px-3 py-6 text-center text-muted">{t("common.loading")}</td></tr>}
        </tbody>
      </table>
    </Card>
  );
}
