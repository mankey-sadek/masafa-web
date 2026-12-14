"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, DataTable, PeriodPills, StatCard } from "@masafa/ui";
import { formatMoney, orderRef, thisWeek, lastWeek, type Range, fmtDate } from "@masafa/utils";
import { Upload } from "lucide-react";
import type { StoreReport } from "@masafa/api";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { statementMocks } from "./mock-statement";

export interface WalletTx {
  id: string;
  purpose: string;
  direction: "DEBIT" | "CREDIT";
  amount: number;
  balanceAfter: number;
  kind: string;
  referenceType: string;
  referenceId: string;
  /** رقم الطلب المعروض (من 2026-12-08)؛ null للحركات القديمة. */
  referenceNumber?: number | null;
  description: string | null;
  createdAt: string;
  /** صفوف التسوية فقط: قيمة الأصناف، والعمولة، ونصيب التاجر من الخصم (amount = الصافي). */
  gross?: number | null;
  commission?: number | null;
  commissionBps?: number | null;
  discount?: number | null;
}
const KINDS = ["ORDER_SETTLEMENT", "REFUND", "WALLET_PAYMENT", "WALLET_PAYMENT_REVERSAL", "CARD_PAYMENT", "PAYOUT", "PAYOUT_HOLD", "PAYOUT_RELEASE", "AD_CHARGE", "AD_REFUND"];
const PAGE_SIZE = 20;

async function mockSummary(): Promise<StoreReport> {
  await new Promise((r) => setTimeout(r, 120));
  return { storeId: "mock-store", orders: 96, completed: 92, cancelled: 4, cancellationRate: 0.04, sales: 1_420_000, discounts: 0, commission: 170_400, net: 1_249_600, avgPrepMinutes: 13 };
}

/** التصميم M05: فترة (هذا الأسبوع / الماضي / مخصص)، تحميل PDF، 4 مؤشرات، وجدول الحركات. */
export function StatementView({ storeId }: { storeId: string }) {
  const t = useTranslations();
  const c = useTranslations("common");
  const s = useTranslations("merchant.statement");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [range, setRangeRaw] = useState<Range>(() => thisWeek());
  const setRange = (r: Range) => { setRangeRaw(r); setCursors([undefined]); };
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  const money = (v?: number | null) => (v == null ? "—" : formatMoney(v, locale));

  const wallet = useQuery({
    queryKey: ["merchant", "wallet", storeId, mock],
    queryFn: async () =>
      mock ? statementMocks.wallet() : (unwrap(await api.GET("/wallets/me", { params: { query: { as: "STORE", storeId } } })) as unknown as { balance: number }),
  });
  const summary = useQuery({
    queryKey: ["merchant", "summary", storeId, range, mock],
    queryFn: async (): Promise<StoreReport> =>
      mock ? mockSummary() : (unwrap(await api.GET("/merchant/reports/summary", { params: { query: { storeId, ...range } } })) as StoreReport),
    placeholderData: keepPreviousData,
  });
  const tx = useQuery({
    queryKey: ["merchant", "wallet-tx", storeId, range, cursor, mock],
    queryFn: async (): Promise<{ items: WalletTx[]; nextCursor: string | null }> =>
      mock
        ? statementMocks.transactions()
        : (unwrap(await api.GET("/wallets/me/transactions", { params: { query: { as: "STORE", storeId, ...range, cursor, limit: PAGE_SIZE } as never } })) as unknown as { items: WalletTx[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
  });

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium" });
  const kind = (k: string) => (KINDS.includes(k) ? s(`kind.${k}`) : k);
  const sm = summary.data;
  const rate = sm?.sales ? (sm.commission ?? 0) / sm.sales : null;
  const columns: ColumnDef<WalletTx>[] = [
    { accessorKey: "createdAt", header: s("date"), cell: ({ row }) => <span className="tabular-nums">{fmtDate(dateFmt, row.original.createdAt)}</span> },
    {
      id: "order",
      header: s("order"),
      cell: ({ row }) =>
        row.original.referenceNumber != null ? (
          <span dir="ltr" className="font-semibold tabular-nums">{orderRef(row.original.referenceNumber)}</span>
        ) : row.original.referenceType === "ORDER" ? (
          <span dir="ltr" className="font-mono text-caption text-muted" title={row.original.referenceId}>#{row.original.referenceId.slice(0, 8)}</span>
        ) : (
          "—"
        ),
    },
    { accessorKey: "kind", header: s("type"), cell: ({ row }) => kind(row.original.kind) },
    {
      id: "gross",
      header: s("amount"),
      cell: ({ row }) =>
        row.original.gross != null ? (
          <span className="tabular-nums">{formatMoney(row.original.gross, locale)}</span>
        ) : (
          <span dir="ltr" className={`tabular-nums ${row.original.direction === "CREDIT" ? "text-success" : "text-danger"}`}>
            {row.original.direction === "CREDIT" ? "+" : "−"} {formatMoney(row.original.amount, locale)}
          </span>
        ),
    },
    { id: "commission", header: s("commissionCol"), cell: ({ row }) => (row.original.commission != null ? <span dir="ltr" className="tabular-nums">− {formatMoney(row.original.commission, locale)}</span> : <span className="text-muted">—</span>) },
    {
      id: "net",
      header: s("netCol"),
      cell: ({ row }) => (
        <span dir="ltr" className={`font-semibold tabular-nums ${row.original.direction === "CREDIT" ? "text-success" : "text-danger"}`}>
          {row.original.direction === "CREDIT" ? "+" : "−"} {formatMoney(row.original.amount, locale)}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1 font-bold">{t("merchant.nav.statement")}</h1>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <PeriodPills
            options={[
              { key: "week", label: c("period.thisWeek"), range: () => thisWeek() },
              { key: "last", label: c("period.lastWeek"), range: () => lastWeek() },
            ]}
            value={range}
            onChange={setRange}
            label={c("period.label")}
            customLabel={c("period.custom")}
            fromLabel={c("from")}
            toLabel={c("to")}
          />
          <Button variant="outline" onClick={() => window.print()}>
            <Upload className="size-[18px]" aria-hidden />
            {s("pdf")}
          </Button>
        </div>
      </div>
      <div className="ms-stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label={s("sales")} value={sm ? money(sm.sales) : "…"} hint={sm ? s("ordersN", { n: new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG").format(sm.completed ?? 0) }) : undefined} />
        <StatCard label={s("commission")} value={sm ? money(sm.commission) : "…"} hint={rate != null ? s("commissionHint", { pct: new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { style: "percent", maximumFractionDigits: 1 }).format(rate) }) : undefined} />
        <StatCard label={s("net")} value={sm ? money(sm.net) : "…"} hint={s("netHint")} />
        <StatCard label={s("balance")} value={wallet.data ? money(wallet.data.balance) : wallet.isError ? "—" : "…"} hint={s("balanceHint")} />
      </div>
      <DataTable
        columns={columns}
        data={tx.data?.items ?? []}
        getRowId={(r) => r.id}
        isLoading={tx.isPending}
        error={tx.isError && tx.error}
        onRetry={() => tx.refetch()}
        labels={{
          loading: c("loading"),
          empty: c("empty"),
          error: c("error"),
          retry: c("retry"),
          next: c("next"),
          previous: c("previous"),
          pageOf: (p: number) => c("page", { page: p }),
        }}
        pagination={{
          page: cursors.length,
          canPrev: cursors.length > 1,
          canNext: Boolean(tx.data?.nextCursor),
          onPrev: () => setCursors((x) => x.slice(0, -1)),
          onNext: () => tx.data?.nextCursor && setCursors((x) => [...x, tx.data!.nextCursor!]),
        }}
      />
      <p className="text-caption text-muted">{s("hint")}</p>
    </div>
  );
}
