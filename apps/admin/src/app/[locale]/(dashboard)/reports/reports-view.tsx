"use client";

import { unwrap, type AdminDriver, type CursorPage, type DriverReport, type StoreReport } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { DataTable, DateRange } from "@masafa/ui";
import { formatMoney, lastDays } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useNumberFormat, useTableLabels } from "@/lib/labels";
import { adminMocks } from "@/lib/mocks";
import { ExportButton } from "./export-button";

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

const shortId = (id?: string) => <span dir="ltr" className="font-mono text-label">{id?.slice(0, 8)}</span>;

const MOCK_NAMES: Record<string, string> = { "store-1": "مشويات أبو علي", "store-2": "بيتزا الحي", "store-3": "سوبر ماركت النور", "store-4": "حلواني الشام", "driver-1": "محمود سامي", "customer-1": "سارة أحمد", "customer-2": "كريم محمد", "customer-3": "منى علي", "customer-4": "أحمد حسن", "customer-5": "ياسمين عادل" };

/** اسم المتجر أو المندوب أو العميل بدل المعرّف. التقارير ترجع المعرّف فقط، فنجيب الاسم من ملفه (مخزن 10 دقائق). */
export function NameCell({ kind, id }: { kind: "store" | "driver" | "customer"; id?: string }) {
  const { api, mock } = useApi();
  const locale = useLocale();
  const q = useQuery({
    queryKey: ["admin", "name", kind, id, mock, locale],
    enabled: !!id,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<string | null> => {
      if (mock) return MOCK_NAMES[id!] ?? null;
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
  return q.data ? <span className="font-semibold" title={id}>{q.data}</span> : shortId(id);
}

export function ReportsView() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const labels = useTableLabels();
  const { num, pct } = useNumberFormat(locale);
  const money = (v?: number) => formatMoney(v ?? 0, locale);
  const [range, setRange] = useState(() => lastDays(30));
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
    { id: "store", header: t("admin.reports.store"), cell: ({ row }) => <NameCell kind="store" id={row.original.storeId} /> },
    { id: "orders", header: t("admin.reports.orders"), cell: ({ row }) => num(row.original.orders) },
    { id: "completed", header: t("admin.reports.completed"), cell: ({ row }) => num(row.original.completed) },
    { id: "rate", header: t("admin.reports.cancellationRate"), cell: ({ row }) => pct(row.original.cancellationRate) },
    { id: "sales", header: t("admin.reports.sales"), cell: ({ row }) => money(row.original.sales) },
    { id: "discounts", header: t("admin.reports.discounts"), cell: ({ row }) => money(row.original.discounts) },
    { id: "commission", header: t("admin.reports.commission"), cell: ({ row }) => money(row.original.commission) },
    { id: "net", header: t("admin.reports.net"), cell: ({ row }) => money(row.original.net) },
    { id: "prep", header: t("admin.reports.avgPrep"), cell: ({ row }) => num(row.original.avgPrepMinutes) },
  ];
  const driverCols: ColumnDef<DriverReport>[] = [
    { id: "driver", header: t("admin.reports.driver"), cell: ({ row }) => <NameCell kind="driver" id={row.original.driverId} /> },
    { id: "trips", header: t("admin.reports.trips"), cell: ({ row }) => num(row.original.trips) },
    { id: "orders", header: t("admin.reports.orders"), cell: ({ row }) => num(row.original.orders) },
    { id: "rides", header: t("admin.reports.rides"), cell: ({ row }) => num(row.original.rides) },
    { id: "parcels", header: t("admin.reports.parcels"), cell: ({ row }) => num(row.original.parcels) },
    { id: "cancelled", header: t("admin.reports.cancelledAfter"), cell: ({ row }) => num(row.original.cancelledAfterAssignment) },
    { id: "byDriver", header: t("admin.reports.cancelledByDriver"), cell: ({ row }) => num(row.original.cancelledByDriver) },
    { id: "byCustomer", header: t("admin.reports.cancelledByCustomer"), cell: ({ row }) => num(row.original.cancelledByCustomer) },
    { id: "gmv", header: t("admin.reports.gmv"), cell: ({ row }) => money(row.original.gmv) },
    { id: "fees", header: t("admin.reports.deliveryFees"), cell: ({ row }) => money(row.original.deliveryFees) },
    { id: "cash", header: t("admin.reports.cash"), cell: ({ row }) => money(row.original.cashCollected) },
    { id: "avg", header: t("admin.reports.avgJob"), cell: ({ row }) => num(row.original.avgJobMinutes) },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-h1 font-bold">{t("admin.nav.reports")}</h1>
          <div className="flex flex-wrap gap-2">
            <ExportButton report="ORDERS" range={range} />
            <ExportButton report="SETTLEMENTS" range={range} />
          </div>
        </div>
        <DateRange
          from={range.from}
          to={range.to}
          onChange={(r) => {
            setRange(r);
            sc.reset();
            dc.reset();
          }}
          labels={{ from: t("common.from"), to: t("common.to") }}
        />
      </div>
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
