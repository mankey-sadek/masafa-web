"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Card, CardTitle, DataTable, DateRange, Select } from "@masafa/ui";
import { addDays, cairoToday, formatMoney } from "@masafa/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useTableLabels } from "@/lib/labels";
import { financeMocks } from "./mock-finance";

export interface Settlement {
  ownerType: "DRIVER" | "STORE";
  ownerId: string;
  jobs: number;
  earned: number;
  paidOut: number;
  balanceNow: number;
  onHoldNow: number;
  cashCollected?: number;
  cashRemitted?: number;
  cashDebtNow?: number;
}
const MAX_DAYS = 92;

/** تسويات الفترة لكل مندوب أو متجر من دفتر القيود (أيام القاهرة، حد أقصى 92 يومًا). */
export function Settlements() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const today = cairoToday();
  const [ownerType, setOwnerType] = useState<"DRIVER" | "STORE">("DRIVER");
  const [range, setRange] = useState({ from: addDays(today, -6), to: today });
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  const tooLong = (Date.parse(range.to) - Date.parse(range.from)) / 86_400_000 + 1 > MAX_DAYS || range.to < range.from;

  const q = useQuery({
    queryKey: ["admin", "settlements", ownerType, range, cursor, mock],
    enabled: !tooLong,
    queryFn: async (): Promise<{ items: Settlement[]; nextCursor: string | null }> =>
      mock
        ? financeMocks.settlements(ownerType)
        : (unwrap(
            await api.GET("/admin/settlements", { params: { query: { ownerType, from: range.from, to: range.to, cursor, limit: 20 } } }),
          ) as unknown as { items: Settlement[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
  });

  const money = (v?: number) => (v == null ? "—" : formatMoney(v, locale));
  const columns: ColumnDef<Settlement>[] = [
    { accessorKey: "ownerId", header: t(`admin.finance.ownerType.${ownerType}`), cell: ({ row }) => <span dir="ltr" className="font-mono text-caption" title={row.original.ownerId}>…{row.original.ownerId.slice(-6)}</span> },
    { accessorKey: "jobs", header: t("admin.finance.jobs"), cell: ({ row }) => <span className="tabular-nums">{row.original.jobs}</span> },
    { accessorKey: "earned", header: t("admin.finance.earned"), cell: ({ row }) => money(row.original.earned) },
    { accessorKey: "paidOut", header: t("admin.finance.paidOut"), cell: ({ row }) => money(row.original.paidOut) },
    ...(ownerType === "DRIVER"
      ? ([
          { accessorKey: "cashCollected", header: t("admin.finance.cashCollected"), cell: ({ row }) => money(row.original.cashCollected) },
          { accessorKey: "cashRemitted", header: t("admin.finance.cashRemitted"), cell: ({ row }) => money(row.original.cashRemitted) },
          { accessorKey: "cashDebtNow", header: t("admin.finance.cashDebtNow"), cell: ({ row }) => money(row.original.cashDebtNow) },
        ] as ColumnDef<Settlement>[])
      : []),
    { accessorKey: "balanceNow", header: t("admin.finance.balanceNow"), cell: ({ row }) => <span className="font-semibold">{money(row.original.balanceNow)}</span> },
    { accessorKey: "onHoldNow", header: t("admin.finance.onHoldNow"), cell: ({ row }) => money(row.original.onHoldNow) },
  ];

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <CardTitle>{t("admin.finance.settlements")}</CardTitle>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Select label={t("admin.finance.owner")} value={ownerType} onChange={(e) => { setOwnerType(e.target.value as "DRIVER" | "STORE"); setCursors([undefined]); }}>
              <option value="DRIVER">{t("admin.finance.ownerType.DRIVER")}</option>
              <option value="STORE">{t("admin.finance.ownerType.STORE")}</option>
            </Select>
          </div>
          <DateRange from={range.from} to={range.to} labels={{ from: t("common.from"), to: t("common.to") }} onChange={(r) => { setRange(r); setCursors([undefined]); }} />
        </div>
      </div>
      {tooLong ? (
        <p role="alert" className="text-label text-danger">{t("admin.finance.rangeTooLong")}</p>
      ) : (
        <DataTable
          columns={columns}
          data={q.data?.items ?? []}
          getRowId={(r) => r.ownerId}
          isLoading={q.isPending}
          error={q.isError && !(q.error instanceof ApiError && q.error.status === 400) && q.error}
          onRetry={() => q.refetch()}
          labels={labels}
          pagination={{
            page: cursors.length,
            canPrev: cursors.length > 1,
            canNext: Boolean(q.data?.nextCursor),
            onPrev: () => setCursors((s) => s.slice(0, -1)),
            onNext: () => q.data?.nextCursor && setCursors((s) => [...s, q.data!.nextCursor!]),
          }}
        />
      )}
    </Card>
  );
}
