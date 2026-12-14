"use client";

import { unwrap, type AdminDriver, type CursorPage, type DriverReport, type StoreReport } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Card, CardTitle, ColumnChart, DataTable, PageHeader, StatCard } from "@masafa/ui";
import { formatMoney, thisMonth } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useNumberFormat, useTableLabels } from "@/lib/labels";
import { adminMocks } from "@/lib/mocks";
import { ExportButton } from "./export-button";
import { PeriodFilter } from "@/components/period-filter";
import type { DayPoint, ServiceKpi } from "@masafa/api";

const PAGE = 20;

/** ترقيم بالمؤشر مع مكدس للرجوع */
function useCursor() {
  const [stack, setStack] = useState<(string | undefined)[]>([undefined]);
  return {
    cursor: stack[stack.length - 1],
    page: stack.length,
    reset: () => setStack([undefined]),
    prev: () => setStack((s) => s.slice(0, -1)),
    next: (c: string) => setStack((s) => [...s, c]),
  };
}


const MOCK_CUSTOMERS = ["هالة سمير", "مصطفى كمال", "نور الهدى", "طارق فؤاد", "ريم خالد", "عمرو جمال"];
const MOCK_NAMES: Record<string, string> = { "store-1": "مشويات أبو علي", "5b1c0e2a-0000-4000-8000-000000000001": "مشويات أبو علي", "5b1c0e2a-0000-4000-8000-000000000003": "بقالة الحي", "store-2": "بيتزا الحي", "store-3": "سوبر ماركت النور", "store-4": "حلواني الشام", "driver-1": "محمود سامي", "customer-1": "سارة أحمد", "customer-2": "كريم محمد", "customer-3": "منى علي", "customer-4": "أحمد حسن", "customer-5": "ياسمين عادل" };

/** اسم المتجر أو المندوب أو العميل بدل المعرّف. التقارير ترجع المعرّف فقط، فنجيب الاسم من ملفه (مخزن 10 دقائق). */
export function NameCell({ kind, id }: { kind: "store" | "driver" | "customer"; id?: string }) {
  const { api, mock } = useApi();
  const locale = useLocale();
  const q = useQuery({
    queryKey: ["admin", "name", kind, id, mock, locale],
    enabled: !!id,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<string | null> => {
      if (mock) return MOCK_NAMES[id!] ?? (id!.startsWith("customer-") ? MOCK_CUSTOMERS[Number(id!.slice(9)) % MOCK_CUSTOMERS.length]! : null);
      if (kind === "store") {
        const s = unwrap(await api.GET("/admin/stores/{storeId}", { params: { path: { storeId: id! } } })) as unknown as { nameAr?: string; nameEn?: string };
        return (locale === "ar" ? s.nameAr : s.nameEn) ?? s.nameAr ?? null;
      }
      if (kind === "customer") {
        const c = unwrap(await api.GET("/admin/customers/{id}", { params: { path: { id: id! } } })) as unknown as { fullName?: string | null; phone?: string };
        return c.fullName ?? c.phone ?? null;
      }
      const d = unwrap(await api.GET("/admin/drivers/{id}", { params: { path: { id: id! } } })) as unknown as AdminDriver;
      return d.fullName ?? d.phone ?? null;
    },
  });
  if (q.isPending && id) return <span className="text-muted">…</span>;
  return q.data ? <PersonName value={q.data} id={id} /> : <span className="text-muted" title={id}>—</span>;
}

/** اسم شخص؛ لو مفيش اسم ورجع رقم تليفون بنعرضه «بدون اسم» والرقم تحته بدل ما يبان كأنه اسم. */
export function PersonName({ value, id }: { value: string; id?: string }) {
  const t = useTranslations("admin.orders");
  if (/^\+?[\d\s-]{8,}$/.test(value)) {
    return (
      <span className="flex flex-col" title={id}>
        <span className="text-muted">{t("noName")}</span>
        <span dir="ltr" className="text-caption tabular-nums text-muted">{value.replace(/^\+20/, "0")}</span>
      </span>
    );
  }
  return <span className="font-semibold" title={id}>{value}</span>;
}

export function ReportsView() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const labels = useTableLabels();
  const { num, pct } = useNumberFormat(locale);
  const money = (v?: number) => formatMoney(v ?? 0, locale);
  const [range, setRange] = useState(() => thisMonth());
  const sc = useCursor();
  const dc = useCursor();

  const stores = useQuery({
    queryKey: ["admin", "reports", "stores", range, sc.cursor, mock],
    queryFn: async (): Promise<CursorPage<StoreReport>> =>
      mock ? adminMocks.stores() : (unwrap(await api.GET("/admin/reports/stores", { params: { query: { ...range, cursor: sc.cursor, limit: PAGE } } })) as CursorPage<StoreReport>),
    placeholderData: keepPreviousData,
  });
  const drivers = useQuery({
    queryKey: ["admin", "reports", "drivers", range, dc.cursor, mock],
    queryFn: async (): Promise<CursorPage<DriverReport>> =>
      mock ? adminMocks.drivers() : (unwrap(await api.GET("/admin/reports/drivers", { params: { query: { ...range, cursor: dc.cursor, limit: PAGE } } })) as CursorPage<DriverReport>),
    placeholderData: keepPreviousData,
  });

  const storeCols: ColumnDef<StoreReport>[] = [
    { id: "store", header: t("admin.reports.store"), meta: { wrapHeader: true }, cell: ({ row }) => <NameCell kind="store" id={row.original.storeId} /> },
    { id: "orders", header: t("admin.reports.orders"), meta: { wrapHeader: true }, cell: ({ row }) => num(row.original.orders) },
    { id: "completed", header: t("admin.reports.completed"), meta: { wrapHeader: true }, cell: ({ row }) => num(row.original.completed) },
    { id: "rate", header: t("admin.reports.cancellationRate"), meta: { wrapHeader: true }, cell: ({ row }) => pct(row.original.cancellationRate) },
    { id: "sales", header: t("admin.reports.sales"), meta: { wrapHeader: true }, cell: ({ row }) => money(row.original.sales) },
    { id: "discounts", header: t("admin.reports.discounts"), meta: { wrapHeader: true }, cell: ({ row }) => money(row.original.discounts) },
    { id: "commission", header: t("admin.reports.commission"), meta: { wrapHeader: true }, cell: ({ row }) => money(row.original.commission) },
    { id: "net", header: t("admin.reports.net"), meta: { wrapHeader: true }, cell: ({ row }) => money(row.original.net) },
    { id: "prep", header: t("admin.reports.avgPrep"), meta: { wrapHeader: true }, cell: ({ row }) => num(row.original.avgPrepMinutes) },
  ];
  const driverCols: ColumnDef<DriverReport>[] = [
    { id: "driver", header: t("admin.reports.driver"), meta: { wrapHeader: true }, cell: ({ row }) => <NameCell kind="driver" id={row.original.driverId} /> },
    { id: "trips", header: t("admin.reports.trips"), meta: { wrapHeader: true }, cell: ({ row }) => num(row.original.trips) },
    { id: "orders", header: t("admin.reports.orders"), meta: { wrapHeader: true, xlOnly: true }, cell: ({ row }) => num(row.original.orders) },
    { id: "rides", header: t("admin.reports.rides"), meta: { wrapHeader: true, xlOnly: true }, cell: ({ row }) => num(row.original.rides) },
    { id: "parcels", header: t("admin.reports.parcels"), meta: { wrapHeader: true, xlOnly: true }, cell: ({ row }) => num(row.original.parcels) },
    { id: "cancelled", header: t("admin.reports.cancelledAfter"), meta: { wrapHeader: true }, cell: ({ row }) => num(row.original.cancelledAfterAssignment) },
    { id: "byDriver", header: t("admin.reports.cancelledByDriver"), meta: { wrapHeader: true, xlOnly: true }, cell: ({ row }) => num(row.original.cancelledByDriver) },
    { id: "byCustomer", header: t("admin.reports.cancelledByCustomer"), meta: { wrapHeader: true, xlOnly: true }, cell: ({ row }) => num(row.original.cancelledByCustomer) },
    { id: "gmv", header: t("admin.reports.gmv"), meta: { wrapHeader: true }, cell: ({ row }) => money(row.original.gmv) },
    { id: "fees", header: t("admin.reports.deliveryFees"), meta: { wrapHeader: true }, cell: ({ row }) => money(row.original.deliveryFees) },
    { id: "cash", header: t("admin.reports.cash"), meta: { wrapHeader: true }, cell: ({ row }) => money(row.original.cashCollected) },
    { id: "avg", header: t("admin.reports.avgJob"), meta: { wrapHeader: true }, cell: ({ row }) => num(row.original.avgJobMinutes) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("admin.nav.reports")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <PeriodFilter value={range} onChange={(r) => { setRange(r); sc.reset(); dc.reset(); }} />
            <ExportButton report="ORDERS" range={range} label={t("admin.reports.exportExcel")} />
          </div>
        }
      />
      <Overview range={range} />
      <ReadyReports range={range} />
      <section className="flex flex-col gap-3" aria-labelledby="stores-report">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="stores-report" className="text-h2 font-bold">{t("admin.reports.stores")}</h2>
          <ExportButton report="STORES" range={range} />
        </div>
        <DataTable
          columns={storeCols}
          data={stores.data?.items ?? []}
          getRowId={(r) => r.storeId!}
          isLoading={stores.isPending}
          error={stores.isError && stores.error}
          onRetry={() => stores.refetch()}
          labels={labels}
          pagination={{ page: sc.page, canPrev: sc.page > 1, canNext: !!stores.data?.nextCursor, onPrev: sc.prev, onNext: () => stores.data?.nextCursor && sc.next(stores.data.nextCursor) }}
        />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="drivers-report">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="drivers-report" className="text-h2 font-bold">{t("admin.reports.drivers")}</h2>
          <ExportButton report="DRIVERS" range={range} />
        </div>
        <DataTable
          columns={driverCols}
          data={drivers.data?.items ?? []}
          getRowId={(r) => r.driverId!}
          isLoading={drivers.isPending}
          error={drivers.isError && drivers.error}
          onRetry={() => drivers.refetch()}
          labels={labels}
          pagination={{ page: dc.page, canPrev: dc.page > 1, canNext: !!drivers.data?.nextCursor, onPrev: dc.prev, onNext: () => drivers.data?.nextCursor && dc.next(drivers.data.nextCursor) }}
        />
      </section>
    </div>
  );
}

interface Dashboard { orders: ServiceKpi; rides: ServiceKpi; parcels: ServiceKpi; series: DayPoint[]; driverRatingAvg?: number | null; driverRatingCount?: number }
const SERVICES = ["orders", "rides", "parcels"] as const;

/** التصميم A13: 4 مؤشرات، الطلبات اليومية، وتوزيع الخدمات. */
function Overview({ range }: { range: { from: string; to: string } }) {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const { num, pct } = useNumberFormat(locale);
  const q = useQuery({
    queryKey: ["admin", "dashboard", range, mock],
    queryFn: async (): Promise<Dashboard> =>
      mock ? adminMocks.dashboard(range.from, range.to) : (unwrap(await api.GET("/admin/dashboard", { params: { query: range } })) as Dashboard),
    placeholderData: keepPreviousData,
  });
  const d = q.data;
  const total = d ? SERVICES.reduce((a, s) => a + (d[s].count ?? 0), 0) : 0;
  const cancelled = d ? SERVICES.reduce((a, s) => a + (d[s].cancelled ?? 0), 0) : 0;
  const revenue = d ? SERVICES.reduce((a, s) => a + (d[s].platformRevenue ?? d[s].commission ?? 0), 0) : 0;
  const v = (x: string) => (d ? x : "…");
  const max = Math.max(1, ...SERVICES.map((s) => d?.[s].count ?? 0));
  return (
    <>
      <div className="ms-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("admin.reports.kpiOrders")} value={v(num(total))} hint={t("admin.reports.kpiOrdersHint")} />
        <StatCard label={t("admin.reports.kpiRevenue")} value={v(formatMoney(revenue, locale))} hint={t("admin.reports.kpiRevenueHint")} />
        <StatCard label={t("admin.reports.cancellationRate")} value={v(pct(total ? cancelled / total : 0))} />
        <StatCard label={t("admin.reports.kpiRating")} value={d ? (d.driverRatingAvg != null ? `${num(d.driverRatingAvg)} ★` : "—") : "…"} hint={t("admin.reports.kpiRatingHint")} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("admin.reports.daily")}</CardTitle>
          <ColumnChart points={(d?.series ?? []).map((p) => ({ label: (p.day ?? "").slice(8), value: p.count ?? 0 }))} highlightLast format={num} />
        </Card>
        <Card className="flex flex-col gap-4">
          <CardTitle>{t("admin.reports.byService")}</CardTitle>
          <ul className="flex flex-col gap-4">
            {SERVICES.map((s) => (
              <li key={s} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-label"><span>{t(`admin.reports.service.${s}`)}</span><span className="font-bold tabular-nums">{d ? num(d[s].count ?? 0) : "…"}</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-black/10">
                  <div className={`h-full rounded-full ${s === "orders" ? "bg-[var(--ms-mint-500)]" : s === "rides" ? "bg-[#111111]" : "bg-[var(--ms-mint-700)]"}`} style={{ width: `${((d?.[s].count ?? 0) / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

const READY = [
  { key: "stores", report: "STORES" },
  { key: "drivers", report: "DRIVERS" },
  { key: "finance", report: "SETTLEMENTS" },
  { key: "orders", report: "ORDERS" },
] as const;

/** «تقارير جاهزة للتصدير»: كل تقرير يولَّد ويُنزَّل Excel للفترة المختارة. */
function ReadyReports({ range }: { range: { from: string; to: string } }) {
  const t = useTranslations("admin.reports");
  const labels = useTableLabels();
  const cols: ColumnDef<(typeof READY)[number]>[] = [
    { id: "title", header: t("readyReport"), cell: ({ row }) => t(`readyRows.${row.original.key}.title`) },
    { id: "desc", header: t("readyIncludes"), cell: ({ row }) => t(`readyRows.${row.original.key}.desc`) },
    { id: "period", header: t("readyPeriod"), cell: () => <span dir="ltr" className="tabular-nums">{range.from} → {range.to}</span> },
    { id: "act", header: "", cell: ({ row }) => <ExportButton report={row.original.report} range={range} label={t("generate")} variant="link" /> },
  ];
  return (
    <Card className="flex flex-col gap-2.5 !p-4">
      <h2 className="text-body-lg font-bold">{t("ready")}</h2>
      <DataTable columns={cols} data={[...READY]} getRowId={(r) => r.key} labels={labels} />
    </Card>
  );
}
