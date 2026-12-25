"use client";

import { ORDER_STATUS_TONE, unwrap, type CursorPage, type OrderStatus, type OrderView } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, DataTable, FilterPill, PageHeader, Segmented } from "@masafa/ui";
import { X } from "lucide-react";
import { NameCell, PersonName } from "../reports/reports-view";
import { formatMoney, lastDays, orderRef } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { RefundPanel } from "@/components/refund-panel";
import { Link } from "@/i18n/navigation";
import { ExportButton } from "../reports/export-button";
import { fetchMockJobs, fetchMockOrders, type OrdersQuery } from "./mock-orders";

const PAGE_SIZE = 20;

/** فلاتر الحالة السريعة كما في التصميم (16). */
const STATUS_PILLS: (OrderStatus | "")[] = ["", "PENDING", "ACCEPTED", "PICKED_UP", "DELIVERED", "CANCELLED"];

type Service = "all" | "orders" | "rides" | "parcels" | "errands" | "bills";
type Kind = Exclude<Service, "all">;
type Tone = "info" | "warning" | "success" | "brand" | "danger" | "neutral";

/** صف موحد للطلبات والمشاوير والطرود. */
interface Job {
  key: string;
  id: string;
  kind: Kind;
  number: number;
  status: string;
  customerId?: string;
  customerName?: string | null;
  storeId?: string;
  storeName?: string | null;
  driverId?: string | null;
  driverName?: string | null;
  total: number;
  createdAt: string;
  order?: OrderView;
  /** «ادفعلي»: بلاغ مفتوح. */
  disputed?: boolean;
}

/** «اتسوقلي» و«ادفعلي» طرود kind = ERRAND / BILL: نفس /admin/parcels بفلتر kind. */
const PARCEL_KIND: Partial<Record<Kind, "PARCEL" | "ERRAND" | "BILL">> = { parcels: "PARCEL", errands: "ERRAND", bills: "BILL" };

/** كبسولات الحالة واحدة للخدمات الثلاث، وكل خدمة لها حالتها في الـ API. */
const STATUS_MAP: Record<Exclude<OrderStatus | "", "">, { rides?: string; parcels?: string; errands?: string; bills?: string }> = {
  PENDING: { rides: "REQUESTED", parcels: "CREATED", errands: "CREATED", bills: "CREATED" },
  ACCEPTED: { rides: "ASSIGNED", parcels: "ASSIGNED", errands: "ASSIGNED", bills: "ASSIGNED" },
  PICKED_UP: { rides: "IN_PROGRESS", parcels: "IN_TRANSIT", errands: "IN_TRANSIT", bills: "IN_TRANSIT" },
  DELIVERED: { rides: "COMPLETED", parcels: "DELIVERED", errands: "DELIVERED", bills: "DELIVERED" },
  CANCELLED: { rides: "CANCELLED", parcels: "CANCELLED", errands: "CANCELLED", bills: "CANCELLED" },
} as Record<Exclude<OrderStatus | "", "">, { rides?: string; parcels?: string; errands?: string; bills?: string }>;
const JOB_TONE: Record<string, Tone> = {
  REQUESTED: "info", CREATED: "info", ASSIGNED: "brand", DRIVER_ARRIVED: "brand", IN_PROGRESS: "brand", PICKED_UP: "brand", IN_TRANSIT: "brand",
  COMPLETED: "success", DELIVERED: "success", CANCELLED: "danger", NO_DRIVER_FOUND: "danger", DELIVERY_FAILED: "warning", RETURNED: "neutral",
};

/** التصميم A03: تبويبات الخدمة، كبسولات الحالة، والجدول (الطلب، الخدمة، العميل، المتجر، المندوب، الإجمالي، الحالة، عرض). البحث من الشريط العلوي. */
export function OrdersTable({ initialQuery = "" }: { initialQuery?: string }) {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [service, setService] = useState<Service>("all");
  const [status, setStatus] = useState<OrderStatus | "">("");
  /** «ادفعلي»: بلاغات العملاء التي تنتظر قرار الإدارة. */
  const [disputed, setDisputed] = useState(false);
  const [search, setSearch] = useState(initialQuery);
  const [crediting, setCrediting] = useState<Job | null>(null);
  const number = search.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/\D/g, "");
  // مكدس المؤشرات: cursors[i] هو مؤشر بداية الصفحة i (الأولى بدون مؤشر). «الكل» يعرض أحدث ما في الخدمات الثلاث بلا ترقيم.
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const page = cursors.length;
  const cursor = service === "all" ? undefined : cursors[cursors.length - 1];

  const fetchKind = async (kind: Kind): Promise<{ items: Job[]; nextCursor: string | null }> => {
    if (kind === "orders") {
      const q: OrdersQuery = { status: status || undefined, q: number || undefined, cursor, limit: PAGE_SIZE };
      const r = mock ? await fetchMockOrders(q) : (unwrap(await api.GET("/admin/orders", { params: { query: q } })) as unknown as CursorPage<OrderView & { customerName?: string | null; storeName?: string | null; driverName?: string | null }>);
      return {
        nextCursor: r.nextCursor ?? null,
        items: r.items.map((o) => {
          const x = o as OrderView & { customerName?: string | null; storeName?: string | null; driverName?: string | null };
          return { key: `o-${o.id}`, id: o.id, kind, number: o.number, status: o.status, customerId: o.customerId, customerName: x.customerName, storeId: o.storeId, storeName: x.storeName, driverId: o.driverId, driverName: x.driverName, total: o.totals.total, createdAt: o.createdAt, order: o };
        }),
      };
    }
    const st = status ? STATUS_MAP[status]?.[kind] : undefined;
    const query = { status: st as never, q: number || undefined, cursor, limit: PAGE_SIZE, ...(PARCEL_KIND[kind] ? { kind: PARCEL_KIND[kind] } : {}), ...(kind === "bills" && service === "bills" && disputed ? { settlement: "DISPUTED" } : {}) };
    type Raw = { id: string; number: number; status: string; customerId?: string; senderId?: string; customerName?: string | null; driverId?: string | null; driverName?: string | null; total?: number; createdAt?: string; requestedAt?: string; errand?: { storeName?: string | null; totalToPay?: number }; bill?: { provider?: string; total?: number; settlement?: string } };
    const r = (mock
      ? await fetchMockJobs(kind, query)
      : kind === "rides"
        ? unwrap(await api.GET("/admin/rides", { params: { query } }))
        : unwrap(await api.GET("/admin/parcels", { params: { query: query as never } }))) as unknown as { items: Raw[]; nextCursor: string | null };
    return {
      nextCursor: r.nextCursor ?? null,
      items: r.items.map((j) => ({
        key: `${kind}-${j.id}`, id: j.id, kind, number: j.number, status: j.status, customerId: j.customerId ?? j.senderId, customerName: j.customerName, driverId: j.driverId, driverName: j.driverName,
        // اتسوقلي: الإجمالي = الفاتورة (أو المتوقع) + الرسوم، والمتجر من اختيار العميل.
        total: j.errand?.totalToPay ?? j.bill?.total ?? j.total ?? 0, storeName: j.errand ? (j.errand.storeName ?? t("admin.errand.nearestStore")) : j.bill?.provider, disputed: j.bill?.settlement === "DISPUTED", createdAt: j.createdAt ?? j.requestedAt ?? "",
      })),
    };
  };

  const query = useQuery({
    queryKey: ["admin", "jobs", { service, status, number, cursor, disputed, mock }],
    queryFn: async (): Promise<{ items: Job[]; nextCursor: string | null }> => {
      if (service !== "all") return fetchKind(service);
      // لو خدمة مش متاحة على السيرفر لسه، نكمّل بالباقي.
      const parts = await Promise.allSettled((["orders", "rides", "parcels", "errands", "bills"] as const).map(fetchKind));
      const ok = parts.flatMap((p) => (p.status === "fulfilled" ? p.value.items : []));
      if (!ok.length && parts.every((p) => p.status === "rejected")) throw (parts[0] as PromiseRejectedResult).reason;
      return { items: ok.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, PAGE_SIZE), nextCursor: null };
    },
    placeholderData: keepPreviousData,
  });

  const reset = () => setCursors([undefined]);
  const jobRef = (j: Job) => orderRef(j.number);
  const label = (j: Job) => (j.kind === "orders" ? t(`orders.status.${j.status as OrderStatus}`) : t(`admin.orders.jobStatus.${j.status}`));
  const tone = (j: Job): Tone => (j.kind === "orders" ? ORDER_STATUS_TONE[j.status as OrderStatus] : (JOB_TONE[j.status] ?? "neutral"));
  const columns: ColumnDef<Job>[] = [
    { id: "number", header: t("admin.orders.order"), cell: ({ row }) => <span dir="ltr" className="font-bold">{jobRef(row.original)}</span> },
    { id: "service", header: t("admin.orders.service"), cell: ({ row }) => t(`admin.orders.serviceName.${row.original.kind}`) },
    { id: "customer", header: t("admin.orders.customer"), cell: ({ row }) => row.original.customerName ? <PersonName value={row.original.customerName} id={row.original.customerId} /> : (row.original.customerId ? <NameCell kind="customer" id={row.original.customerId} /> : "—") },
    { id: "store", header: t("admin.orders.store"), cell: ({ row }) => row.original.storeName ?? (row.original.storeId ? <NameCell kind="store" id={row.original.storeId} /> : <span className="text-muted">—</span>) },
    { id: "driver", header: t("admin.orders.driver"), cell: ({ row }) => row.original.driverName ?? (row.original.driverId ? <NameCell kind="driver" id={row.original.driverId} /> : <span className="text-muted">—</span>) },
    { id: "total", header: t("orders.total"), cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.total, locale)}</span> },
    { id: "status", header: t("orders.status_"), cell: ({ row }) => row.original.disputed ? <Badge tone="danger">{t("admin.bill.settlement.DISPUTED")}</Badge> : <Badge tone={tone(row.original)}>{label(row.original)}</Badge> },
    {
      id: "actions",
      header: "",
      cell: ({ row }) =>
        row.original.kind === "errands" || row.original.kind === "bills" ? (
          <Link href={`/${row.original.kind}/${row.original.id}`} aria-label={`${t("admin.orders.view")} ${jobRef(row.original)}`} className="text-label font-bold text-link underline underline-offset-4">
            {t("admin.orders.view")}
          </Link>
        ) : row.original.kind === "orders" ? (
          <Link href={`/orders/${row.original.number}`} aria-label={`${t("admin.orders.view")} ${jobRef(row.original)}`} className="text-label font-bold text-link underline underline-offset-4">
            {t("admin.orders.view")}
          </Link>
        ) : (
          <Button variant="link" aria-label={`${t("admin.orders.view")} ${jobRef(row.original)}`} onClick={() => setCrediting(row.original)}>
            {t("admin.orders.view")}
          </Button>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("admin.nav.orders")} actions={<ExportButton report="ORDERS" range={lastDays(30)} />} />
      <Segmented
        className="w-fit"
        label={t("admin.orders.service")}
        value={service}
        onChange={(v) => { setService(v as Service); setDisputed(false); reset(); }}
        options={(["all", "orders", "rides", "parcels", "errands", "bills"] as const).map((v) => ({ value: v, label: t(`admin.orders.tab.${v}`) }))}
      />
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("orders.filterStatus")}>
        {STATUS_PILLS.map((st) => (
          <FilterPill key={st || "all"} selected={status === st && !disputed} onClick={() => { setStatus(st); setDisputed(false); reset(); }}>
            {st ? t(`orders.status.${st}`) : t("orders.allStatuses")}
          </FilterPill>
        ))}
        {service === "bills" && (
          <FilterPill selected={disputed} onClick={() => { setDisputed(!disputed); setStatus(""); reset(); }}>
            {t("admin.bill.disputedOnly")}
          </FilterPill>
        )}
        {number && (
          <button type="button" className="ms-glass-flat inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-label font-semibold" aria-label={t("admin.orders.clearSearch")} onClick={() => { setSearch(""); reset(); }}>
            <span dir="ltr">{orderRef(number)}</span>
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        getRowId={(r) => r.key}
        isLoading={query.isPending}
        error={query.isError && query.error}
        onRetry={() => query.refetch()}
        onClearFilters={status || number || disputed ? () => { setStatus(""); setDisputed(false); setSearch(""); reset(); } : undefined}
        pagination={{
          page,
          canPrev: page > 1,
          canNext: Boolean(query.data?.nextCursor),
          onPrev: () => setCursors((c) => c.slice(0, -1)),
          onNext: () => query.data?.nextCursor && setCursors((c) => [...c, query.data!.nextCursor!]),
        }}
        labels={{
          loading: t("common.loading"),
          empty: t("common.empty"),
          error: t("common.error"),
          retry: t("common.retry"),
          next: t("common.next"),
          previous: t("common.previous"),
          pageOf: (p, n) => (n ? t("common.pageOf", { page: p, pages: n }) : t("common.page", { page: p })),
        }}
      />
      {crediting && <RefundPanel job={{ id: crediting.id, ref: jobRef(crediting), customerId: crediting.customerId ?? "", order: crediting.order }} onClose={() => setCrediting(null)} />}
    </div>
  );
}
