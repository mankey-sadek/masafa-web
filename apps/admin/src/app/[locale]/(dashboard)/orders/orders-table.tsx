"use client";

import { ORDER_STATUS_TONE, unwrap, type CursorPage, type OrderStatus, type OrderView } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, DataTable, FilterPill, PageHeader } from "@masafa/ui";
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

export function OrdersTable({ initialQuery = "" }: { initialQuery?: string }) {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [search, setSearch] = useState(initialQuery);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [crediting, setCrediting] = useState<OrderView | null>(null);
  const number = search.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/\D/g, "");
  // مكدس المؤشرات: cursors[i] هو مؤشر بداية الصفحة i (الأولى بدون مؤشر)
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const page = cursors.length;
  const cursor = cursors[cursors.length - 1];

  const query = useQuery({
    queryKey: ["admin", "orders", { status, number, from, to, cursor, mock }],
    queryFn: async (): Promise<CursorPage<OrderView>> => {
      const q: OrdersQuery = { status: status || undefined, q: number || undefined, from: from || undefined, to: to || undefined, cursor, limit: PAGE_SIZE };
      if (mock) return fetchMockOrders(q);
      return unwrap(await api.GET("/admin/orders", { params: { query: q } })) as unknown as CursorPage<OrderView>;
    },
    placeholderData: keepPreviousData,
  });

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" });
  const columns: ColumnDef<OrderView>[] = [
    { accessorKey: "number", header: t("orders.number"), cell: ({ row }) => <span dir="ltr" className="font-semibold">{orderRef(row.original.number)}</span> },
    { accessorKey: "status", header: t("orders.status_"), cell: ({ row }) => <Badge tone={ORDER_STATUS_TONE[row.original.status]}>{t(`orders.status.${row.original.status}`)}</Badge> },
    { accessorKey: "paymentMethod", header: t("orders.paymentMethod"), cell: ({ row }) => t(`orders.payment.${row.original.paymentMethod}`) },
    { id: "total", header: t("orders.total"), cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.totals.total, locale)}</span> },
    { accessorKey: "createdAt", header: t("orders.time"), cell: ({ row }) => dateFmt.format(new Date(row.original.createdAt)) },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <Button size="sm" variant="ghost" aria-label={`${t("admin.goodwill.action")} ${orderRef(row.original.number)}`} onClick={() => setCrediting(row.original)}>
          {t("admin.goodwill.action")}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("admin.nav.orders")} actions={<ExportButton report="ORDERS" range={from && to ? { from, to } : lastDays(30)} />} />
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("orders.filterStatus")}>
        {STATUS_PILLS.map((st) => (
          <FilterPill key={st || "all"} selected={status === st} onClick={() => { setStatus(st); setCursors([undefined]); }}>
            {st ? t(`orders.status.${st}`) : t("orders.allStatuses")}
          </FilterPill>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 text-label font-semibold">
          {t("orders.searchNumber")}
          <input
            type="search"
            inputMode="numeric"
            dir="ltr"
            className="min-h-touch rounded-md border border-border bg-surface px-3 text-body font-normal"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCursors([undefined]);
            }}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-label font-semibold">
          {t("orders.from")}
          <input
            type="date"
            className="min-h-touch rounded-md border border-border bg-surface px-3 text-body font-normal"
            value={from}
            max={to || undefined}
            onChange={(e) => {
              setFrom(e.target.value);
              setCursors([undefined]);
            }}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-label font-semibold">
          {t("orders.to")}
          <input
            type="date"
            className="min-h-touch rounded-md border border-border bg-surface px-3 text-body font-normal"
            value={to}
            min={from || undefined}
            onChange={(e) => {
              setTo(e.target.value);
              setCursors([undefined]);
            }}
          />
        </label>
      </div>
      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        getRowId={(r) => r.id}
        isLoading={query.isPending}
        error={query.isError && query.error}
        onRetry={() => query.refetch()}
        onClearFilters={status || search || from || to ? () => { setStatus(""); setSearch(""); setFrom(""); setTo(""); setCursors([undefined]); } : undefined}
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
