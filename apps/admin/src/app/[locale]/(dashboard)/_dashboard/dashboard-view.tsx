"use client";

import { ORDER_STATUS_TONE, unwrap, type CursorPage, type DayPoint, type OrderView, type ServiceKpi } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Card, CardTitle, ErrorState, FilterPill, LoadingState, PageHeader, StatCard } from "@masafa/ui";
import { formatMoney, lastDays, orderRef } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { useNumberFormat } from "@/lib/labels";
import { adminMocks } from "@/lib/mocks";
import type { AdminDriversPage } from "@masafa/api";
import { driverMocks } from "../drivers/mock-drivers";
import { fetchMockOrders } from "../orders/mock-orders";
import { NameCell } from "../reports/reports-view";
import { supportMocks } from "../support/mock-support";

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
const LATE_MS = 15 * 60_000;
const STALE_TICKET_MS = 60 * 60_000;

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
              <Columns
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

/** أعمدة رأسية: الحالي بالنعناعي والباقي رمادي، والمحور كل عمودين. */
function Columns({ points, highlight, highlightLast, format }: { points: { label: string; value: number }[]; highlight?: number; highlightLast?: boolean; format: (n: number) => string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <div className="flex h-52 items-end gap-1.5" role="img" aria-label={points.map((p) => `${p.label}: ${format(p.value)}`).join("، ")}>
      {points.map((p, i) => {
        const on = highlight != null ? Number(p.label) === highlight : highlightLast && i === points.length - 1;
        return (
          <div key={p.label + i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${p.label}: ${format(p.value)}`}>
            <div className={`w-full max-w-7 rounded-t-[6px] ${on ? "bg-[var(--ms-mint-500)]" : "bg-black/15"}`} style={{ height: `${Math.max(2, (p.value / max) * 100)}%` }} />
            <span className={`text-[10px] tabular-nums text-muted ${points.length > 14 && i % 2 ? "invisible" : ""}`}>{p.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/** تنبيهات تحتاج تدخلًا: طلبات متأخرة 15 دقيقة عن وقت التجهيز، مناديب بانتظار المراجعة، تذاكر مفتوحة منذ أكثر من ساعة. */
function Alerts() {
  const t = useTranslations("admin.kpi");
  const { num } = useNumberFormat(useLocale() as "ar" | "en");
  const { api, mock } = useApi();
  const late = useQuery({
    queryKey: ["admin", "alerts", "late", mock],
    refetchInterval: 60_000,
    queryFn: async (): Promise<OrderView[]> => {
      const page = mock
        ? await fetchMockOrders({ status: "ACCEPTED", limit: 50 })
        : (unwrap(await api.GET("/admin/orders", { params: { query: { status: "ACCEPTED", limit: 50 } } })) as unknown as CursorPage<OrderView>);
      return page.items.filter((o) => o.estimatedReadyAt && Date.now() - new Date(o.estimatedReadyAt).getTime() > LATE_MS);
    },
  });
  const review = useQuery({
    queryKey: ["admin", "alerts", "review", mock],
    queryFn: async () =>
      (mock ? await driverMocks.list("UNDER_REVIEW") : (unwrap(await api.GET("/admin/drivers", { params: { query: { status: "UNDER_REVIEW", limit: 100 } } })) as unknown as AdminDriversPage)).items.length,
  });
  const tickets = useQuery({
    queryKey: ["admin", "alerts", "tickets", mock],
    refetchInterval: 60_000,
    queryFn: async () => {
      const page = mock
        ? await supportMocks.list({ status: "OPEN" }, "")
        : (unwrap(await api.GET("/admin/support/tickets", { params: { query: { status: "OPEN", limit: 100 } } })) as unknown as { items: { createdAt: string }[] });
      return page.items.filter((x) => Date.now() - new Date(x.createdAt).getTime() > STALE_TICKET_MS).length;
    },
  });
  const rows: { tone: "danger" | "warning" | "info"; tag: string; text: string; href: string }[] = [
    ...(late.data ?? []).slice(0, 3).map((o) => ({ tone: "danger" as const, tag: t("alertLate"), text: t("alertLateText", { ref: orderRef(o.number) }), href: `/orders?q=${o.number}` })),
    ...(review.data ? [{ tone: "warning" as const, tag: t("alertReview"), text: t("alertReviewText", { n: num(review.data) }), href: "/drivers" }] : []),
    ...(tickets.data ? [{ tone: "info" as const, tag: t("alertSupport"), text: t("alertSupportText", { n: num(tickets.data) }), href: "/support" }] : []),
  ];
  return (
    <Card id="alerts" className="flex flex-col gap-2" role="region" aria-label={t("alerts")}>
      <CardTitle>{t("alerts")}</CardTitle>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-label text-muted">{late.isPending || review.isPending || tickets.isPending ? "…" : t("noAlerts")}</p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((r) => (
            <li key={r.text} className="border-b border-border last:border-0">
              <Link href={r.href} className="flex items-center gap-2 py-2.5 text-label hover:text-link">
                <Badge tone={r.tone}><span aria-hidden className="me-1 inline-block size-1.5 rounded-full bg-current align-middle" />{r.tag}</Badge>
                <span>{r.text}</span>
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
