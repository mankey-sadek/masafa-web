"use client";

import { Badge, DataTable } from "@masafa/ui";
import { formatMoney } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { fetchOrders, type AdminOrder } from "./mock-orders";

const statusTone = {
  new: "info",
  preparing: "warning",
  delivering: "warning",
  delivered: "success",
  cancelled: "danger",
} as const;

export function OrdersTable() {
  const t = useTranslations("common");
  const ts = useTranslations("admin.orderStatus");
  const locale = useLocale() as "ar" | "en";
  const [page, setPage] = useState(1);
  const [sorting, setSorting] = useState<SortingState>([{ id: "createdAt", desc: true }]);
  const pageSize = 10;
  const sort = sorting[0] ? `${sorting[0].id}:${sorting[0].desc ? "desc" : "asc"}` : undefined;

  const query = useQuery({
    queryKey: ["admin", "orders", { page, pageSize, sort }],
    queryFn: () => fetchOrders({ page, pageSize, sort }),
    placeholderData: keepPreviousData,
  });

  const columns: ColumnDef<AdminOrder>[] = [
    { accessorKey: "code", header: "#", enableSorting: false },
    { accessorKey: "merchant", header: locale === "ar" ? "التاجر" : "Merchant", enableSorting: false },
    { accessorKey: "customer", header: locale === "ar" ? "العميل" : "Customer", enableSorting: false },
    {
      accessorKey: "status",
      header: locale === "ar" ? "الحالة" : "Status",
      enableSorting: false,
      cell: ({ row }) => <Badge tone={statusTone[row.original.status]}>{ts(row.original.status)}</Badge>,
    },
    {
      accessorKey: "totalPiasters",
      header: locale === "ar" ? "الإجمالي" : "Total",
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.totalPiasters, locale)}</span>,
    },
    {
      accessorKey: "createdAt",
      header: locale === "ar" ? "الوقت" : "Time",
      cell: ({ row }) =>
        new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" }).format(
          new Date(row.original.createdAt),
        ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={query.data?.items ?? []}
      total={query.data?.total ?? 0}
      page={page}
      pageSize={pageSize}
      onPageChange={setPage}
      sorting={sorting}
      onSortingChange={(s) => {
        setSorting(s);
        setPage(1);
      }}
      isLoading={query.isPending}
      error={query.isError}
      onRetry={() => query.refetch()}
      getRowId={(r) => r.id}
      labels={{
        loading: t("loading"),
        empty: t("empty"),
        error: t("error"),
        retry: t("retry"),
        next: t("next"),
        previous: t("previous"),
        pageOf: (p, n) => t("pageOf", { page: p, pages: n }),
      }}
    />
  );
}
