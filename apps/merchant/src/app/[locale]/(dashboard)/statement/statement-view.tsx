"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, DataTable, ErrorState, LoadingState, StatCard } from "@masafa/ui";
import { formatMoney } from "@masafa/utils";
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
}
const KINDS = ["ORDER_SETTLEMENT", "REFUND", "WALLET_PAYMENT", "WALLET_PAYMENT_REVERSAL", "CARD_PAYMENT", "PAYOUT", "PAYOUT_HOLD", "PAYOUT_RELEASE"];
const PAGE_SIZE = 20;

export function StatementView({ storeId }: { storeId: string }) {
  const t = useTranslations();
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];

  const wallet = useQuery({
    queryKey: ["merchant", "wallet", storeId, mock],
    queryFn: async () =>
      mock ? statementMocks.wallet() : (unwrap(await api.GET("/wallets/me", { params: { query: { as: "STORE", storeId } } })) as unknown as { balance: number }),
  });
  const tx = useQuery({
    queryKey: ["merchant", "wallet-tx", storeId, cursor, mock],
    queryFn: async (): Promise<{ items: WalletTx[]; nextCursor: string | null }> =>
      mock
        ? statementMocks.transactions()
        : (unwrap(await api.GET("/wallets/me/transactions", { params: { query: { as: "STORE", storeId, cursor, limit: PAGE_SIZE } } })) as unknown as { items: WalletTx[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
  });

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" });
  const kind = (k: string) => (KINDS.includes(k) ? t(`merchant.statement.kind.${k}`) : k);
  const columns: ColumnDef<WalletTx>[] = [
    { accessorKey: "createdAt", header: t("merchant.statement.time"), cell: ({ row }) => dateFmt.format(new Date(row.original.createdAt)) },
    {
      accessorKey: "kind",
      header: t("merchant.statement.type"),
      cell: ({ row }) => (
        <span className="flex flex-col">
          <span>
            {row.original.kind === "ORDER_SETTLEMENT" && row.original.referenceNumber != null
              ? t("merchant.statement.orderRef", { n: row.original.referenceNumber })
              : kind(row.original.kind)}
          </span>
          {row.original.referenceType === "ORDER" && row.original.referenceNumber == null && (
            <span className="text-caption text-muted" dir="ltr" title={row.original.referenceId}>#{row.original.referenceId.slice(0, 8)}</span>
          )}
        </span>
      ),
    },
    {
      accessorKey: "amount",
      header: t("merchant.statement.amount"),
      cell: ({ row }) => (
        <Badge tone={row.original.direction === "CREDIT" ? "success" : "danger"}>
          <span className="tabular-nums" dir="ltr">{row.original.direction === "CREDIT" ? "+" : "−"}{formatMoney(row.original.amount, locale)}</span>
        </Badge>
      ),
    },
    { accessorKey: "balanceAfter", header: t("merchant.statement.balanceAfter"), cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.balanceAfter, locale)}</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      {wallet.isPending ? (
        <LoadingState label={c("loading")} />
      ) : wallet.isError ? (
        <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => wallet.refetch()} error={wallet.error} />
      ) : (
        <div className="max-w-sm">
          <StatCard label={t("merchant.statement.balance")} value={formatMoney(wallet.data.balance, locale)} />
        </div>
      )}
      <p className="text-label text-muted">{t("merchant.statement.hint")}</p>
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
          onPrev: () => setCursors((s) => s.slice(0, -1)),
          onNext: () => tx.data?.nextCursor && setCursors((s) => [...s, tx.data!.nextCursor!]),
        }}
      />
    </div>
  );
}
