"use client";

import { ORDER_STATUS_TONE, unwrap, type CursorPage, type OrderStatus, type OrderView } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, DataTable, EmptyState, FilterPill, PageHeader, Segmented } from "@masafa/ui";
import { X } from "lucide-react";
import { NameCell } from "../reports/reports-view";
import { formatMoney, lastDays, orderRef } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { GoodwillCredit } from "@/components/goodwill-credit";
import { PaymentRefund } from "@/components/payment-refund";
import { ExportButton } from "../reports/export-button";
import { fetchMockOrders, type OrdersQuery } from "./mock-orders";

const PAGE_SIZE = 20;

/** فلاتر الحالة السريعة كما في التصميم (16). */
const STATUS_PILLS: (OrderStatus | "")[] = ["", "PENDING", "ACCEPTED", "PICKED_UP", "DELIVERED", "CANCELLED"];

type Service = "all" | "orders" | "rides" | "parcels";

/** التصميم A03: تبويبات الخدمة، كبسولات الحالة، والجدول (الطلب، الخدمة، العميل، المتجر، المندوب، الإجمالي، الحالة، عرض). البحث من الشريط العلوي. */
export function OrdersTable({ initialQuery = "" }: { initialQuery?: string }) {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [service, setService] = useState<Service>("all");
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [search, setSearch] = useState(initialQuery);
  const [crediting, setCrediting] = useState<OrderView | null>(null);
  const number = search.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/\D/g, "");
  // مكدس المؤشرات: cursors[i] هو مؤشر بداية الصفحة i (الأولى بدون مؤشر)
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const page = cursors.length;
  const cursor = cursors[cursors.length - 1];
  // قوائم المشاوير والطرود للأدمن لسه مش في الـ API (اتطلبت من الباك إند)، فالتبويبين دول بيعرضوا حالة فاضية واضحة.
  const supported = service === "all" || service === "orders";

  const query = useQuery({
    queryKey: ["admin", "orders", { status, number, cursor, mock }],
    enabled: supported,
    queryFn: async (): Promise<CursorPage<OrderView>> => {
      const q: OrdersQuery = { status: status || undefined, q: number || undefined, cursor, limit: PAGE_SIZE };
      if (mock) return fetchMockOrders(q);
      return unwrap(await api.GET("/admin/orders", { params: { query: q } })) as unknown as CursorPage<OrderView>;
    },
    placeholderData: keepPreviousData,
  });

  const reset = () => setCursors([undefined]);
  const columns: ColumnDef<OrderView>[] = [
    { accessorKey: "number", header: t("admin.orders.order"), cell: ({ row }) => <span dir="ltr" className="font-bold">{orderRef(row.original.number)}</span> },
    { id: "service", header: t("admin.orders.service"), cell: () => t("admin.orders.serviceName.orders") },
    { id: "customer", header: t("admin.orders.customer"), cell: ({ row }) => <NameCell kind="customer" id={row.original.customerId} /> },
    { id: "store", header: t("admin.orders.store"), cell: ({ row }) => <NameCell kind="store" id={row.original.storeId} /> },
    { id: "driver", header: t("admin.orders.driver"), cell: ({ row }) => (row.original.driverId ? <NameCell kind="driver" id={row.original.driverId} /> : <span className="text-muted">—</span>) },
    { id: "total", header: t("orders.total"), cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.totals.total, locale)}</span> },
    { accessorKey: "status", header: t("orders.status_"), cell: ({ row }) => <Badge tone={ORDER_STATUS_TONE[row.original.status]}>{t(`orders.status.${row.original.status}`)}</Badge> },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <Button variant="link" aria-label={`${t("admin.orders.view")} ${orderRef(row.original.number)}`} onClick={() => setCrediting(row.original)}>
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
        onChange={(v) => { setService(v as Service); reset(); }}
        options={(["all", "orders", "rides", "parcels"] as const).map((v) => ({ value: v, label: t(`admin.orders.tab.${v}`) }))}
      />
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("orders.filterStatus")}>
        {STATUS_PILLS.map((st) => (
          <FilterPill key={st || "all"} selected={status === st} onClick={() => { setStatus(st); reset(); }}>
            {st ? t(`orders.status.${st}`) : t("orders.allStatuses")}
          </FilterPill>
        ))}
        {number && (
          <button type="button" className="ms-glass-flat inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold" aria-label={t("admin.orders.clearSearch")} onClick={() => { setSearch(""); reset(); }}>
            <span dir="ltr">{orderRef(number)}</span>
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      {!supported ? (
        <Card><EmptyState title={t("admin.orders.serviceSoon")} /></Card>
      ) : (
      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        getRowId={(r) => r.id}
        isLoading={query.isPending}
        error={query.isError && query.error}
        onRetry={() => query.refetch()}
        onClearFilters={status || number ? () => { setStatus(""); setSearch(""); reset(); } : undefined}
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
      )}
      {crediting && (
        <Card className="ms-screen-enter flex flex-col gap-2" role="region" aria-label={`${t("admin.goodwill.title")} ${orderRef(crediting.number)}`}>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>{t(crediting.paymentId ? "admin.refund.panel" : "admin.goodwill.title")} · <span dir="ltr">{orderRef(crediting.number)}</span></CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setCrediting(null)}>{t("common.cancel")}</Button>
          </div>
          {crediting.paymentId && (
            <>
              <h3 className="text-label font-semibold">{t("admin.refund.title")}</h3>
              <p className="text-caption text-muted">{t("admin.refund.hint")}</p>
              <PaymentRefund key={`r-${crediting.id}`} paymentId={crediting.paymentId} max={crediting.totals.total - (crediting.refundedAmount ?? 0)} onDone={() => setCrediting(null)} />
              <h3 className="mt-2 text-label font-semibold">{t("admin.goodwill.title")}</h3>
            </>
          )}
          <p className="text-caption text-muted">{t("admin.goodwill.hint")}</p>
          <GoodwillCredit key={crediting.id} customerId={crediting.customerId} referenceId={crediting.id} onDone={() => setCrediting(null)} />
        </Card>
      )}
    </div>
  );
}
