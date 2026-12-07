"use client";

import { ORDER_STATUSES, unwrap, type CursorPage, type OrderStatus, type OrderView } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, DataTable } from "@masafa/ui";
import { formatMoney } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { fetchMockOrders, type OrdersQuery } from "./mock-orders";

export const statusTone: Record<OrderStatus, NonNullable<BadgeProps["tone"]>> = {
  AWAITING_PAYMENT: "neutral",
  PENDING: "info",
  ACCEPTED: "warning",
  ITEM_UNAVAILABLE: "danger",
  REJECTED: "danger",
  READY: "success",
  ASSIGNED: "info",
  PICKED_UP: "warning",
  DELIVERED: "success",
  CANCELLED: "danger",
};

const PAGE_SIZE = 20;

export function OrdersTable() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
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
    { accessorKey: "number", header: t("orders.number"), cell: ({ row }) => <span dir="ltr">#{row.original.number}</span> },
    { accessorKey: "status", header: t("orders.status_"), cell: ({ row }) => <Badge tone={statusTone[row.original.status]}>{t(`orders.status.${row.original.status}`)}</Badge> },
    { accessorKey: "paymentMethod", header: t("orders.paymentMethod"), cell: ({ row }) => t(`orders.payment.${row.original.paymentMethod}`) },
    { id: "total", header: t("orders.total"), cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.totals.total, locale)}</span> },
    { accessorKey: "createdAt", header: t("orders.time"), cell: ({ row }) => dateFmt.format(new Date(row.original.createdAt)) },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
          {t("orders.filterStatus")}
          <select
            className="min-h-touch rounded-md border border-border bg-surface px-3 text-body font-normal"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as OrderStatus | "");
              setCursors([undefined]);
            }}
          >
            <option value="">{t("common.all")}</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`orders.status.${s}`)}
              </option>
            ))}
          </select>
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
        error={query.isError}
        onRetry={() => query.refetch()}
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
    </div>
  );
}
