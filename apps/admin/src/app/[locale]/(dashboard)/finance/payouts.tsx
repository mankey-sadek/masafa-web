"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, DataTable, FilterPill, Input } from "@masafa/ui";
import { NameCell } from "../reports/reports-view";
import { formatMoney, fmtDate } from "@masafa/utils";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useTableLabels } from "@/lib/labels";
import { financeMocks } from "./mock-finance";

export type PayoutStatus = "REQUESTED" | "APPROVED" | "PAID" | "REJECTED";
export interface Payout {
  id: string;
  ownerType: "DRIVER" | "STORE";
  ownerId: string;
  amount: number;
  method: "BANK" | "INSTAPAY" | "VODAFONE_CASH";
  destination: Record<string, unknown>;
  status: PayoutStatus;
  note: string | null;
  createdAt: string;
  paidAt: string | null;
}
type Decision = "APPROVE" | "REJECT" | "MARK_PAID";
const STATUSES: PayoutStatus[] = ["REQUESTED", "APPROVED", "PAID", "REJECTED"];
const tone: Record<PayoutStatus, NonNullable<BadgeProps["tone"]>> = { REQUESTED: "info", APPROVED: "warning", PAID: "success", REJECTED: "danger" };

/** إجراءات الصف روابط زي التصميم: اعتماد / تأكيد التحويل / رفض / الإيصال. الرفض والتحويل يطلبوا نص قبل التأكيد. */
function Actions({ p }: { p: Payout }) {
  const t = useTranslations("admin.finance");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [mode, setMode] = useState<"REJECT" | "MARK_PAID" | "RECEIPT" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const decide = useMutation({
    mutationFn: async (decision: Decision) =>
      mock
        ? financeMocks.decide(p.id, decision, note.trim() || undefined)
        : unwrap(await api.POST("/admin/payouts/{payoutId}/decision", { params: { path: { payoutId: p.id } }, body: { decision, ...(note.trim() ? { note: note.trim() } : {}) } })),
    onSuccess: () => { setMode(null); setNote(""); return qc.invalidateQueries({ queryKey: ["admin", "payouts"] }); },
    onError: (e) => setError(e instanceof ApiError && e.status === 409 ? t("invalidTransition") : c("error")),
  });
  const run = (d: Decision) => {
    if (d === "REJECT" && !note.trim()) return setError(t("rejectReason"));
    setError(undefined);
    decide.mutate(d);
  };
  if (p.status === "REJECTED") return <span className="text-caption text-muted">{p.note ?? "—"}</span>;
  if (p.status === "PAID")
    return mode === "RECEIPT" ? (
      <span className="text-caption" dir="ltr">{p.note ?? "—"}</span>
    ) : (
      <Button variant="link" onClick={() => setMode("RECEIPT")}>{t("receipt")}</Button>
    );
  if (mode === "REJECT" || mode === "MARK_PAID")
    return (
      <div className="flex min-w-56 flex-col gap-1.5">
        <Input aria-label={mode === "MARK_PAID" ? t("transferRef") : t("note")} placeholder={mode === "MARK_PAID" ? t("transferRef") : t("note")} value={note} onChange={(e) => setNote(e.target.value)} />
        <span className="flex gap-3">
          <Button variant="link" disabled={decide.isPending} onClick={() => run(mode)}>{t("confirm")}</Button>
          <Button variant="link" className="!text-muted" onClick={() => { setMode(null); setError(undefined); }}>{c("cancel")}</Button>
        </span>
        {error && <span role="alert" className="text-caption text-danger">{error}</span>}
      </div>
    );
  return (
    <span className="flex flex-wrap items-center gap-3">
      {p.status === "REQUESTED" && <Button variant="link" disabled={decide.isPending} onClick={() => run("APPROVE")}>{t("approvePayout")}</Button>}
      {p.status === "APPROVED" && <Button variant="link" onClick={() => setMode("MARK_PAID")}>{t("markPaid")}</Button>}
      <Button variant="link" className="!text-danger" onClick={() => setMode("REJECT")}>{t("rejectPayout")}</Button>
      {error && <span role="alert" className="text-caption text-danger">{error}</span>}
    </span>
  );
}

/** طلبات السحب (التصميم A10: «تسويات التجار» و«سحوبات المناديب»): الجهة، التاريخ، المبلغ، الطريقة، الحالة، والإجراء. */
export function Payouts({ ownerType }: { ownerType: "DRIVER" | "STORE" }) {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const [status, setStatus] = useState<PayoutStatus | "">("");
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];

  const q = useQuery({
    queryKey: ["admin", "payouts", status, ownerType, cursor, mock],
    queryFn: async (): Promise<{ items: Payout[]; nextCursor: string | null }> =>
      mock
        ? financeMocks.payouts(status || undefined, ownerType)
        : (unwrap(await api.GET("/admin/payouts", { params: { query: { status: status || undefined, ownerType, cursor, limit: 20 } } })) as unknown as { items: Payout[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
  });

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium" });
  const columns: ColumnDef<Payout>[] = [
    { id: "owner", header: t("admin.finance.party"), cell: ({ row }) => <span className="font-semibold"><NameCell kind={row.original.ownerType === "STORE" ? "store" : "driver"} id={row.original.ownerId} /></span> },
    { accessorKey: "createdAt", header: t("admin.finance.periodCol"), cell: ({ row }) => <span className="tabular-nums">{fmtDate(dateFmt, row.original.createdAt)}</span> },
    { accessorKey: "amount", header: t("admin.finance.amount"), cell: ({ row }) => <span className="font-semibold tabular-nums">{formatMoney(row.original.amount, locale)}</span> },
    {
      accessorKey: "method",
      header: t("admin.finance.method"),
      cell: ({ row }) => (
        <span title={Object.values(row.original.destination ?? {}).filter((v) => typeof v === "string" || typeof v === "number").join(" · ")}>{t(`admin.finance.methods.${row.original.method}`)}</span>
      ),
    },
    { accessorKey: "status", header: t("admin.finance.status"), cell: ({ row }) => <Badge tone={tone[row.original.status]}>{t(`admin.finance.payoutStatus.${row.original.status}`)}</Badge> },
    { id: "actions", header: "", cell: ({ row }) => <Actions key={`${row.original.id}-${row.original.status}`} p={row.original} /> },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={t("admin.finance.status")} className="flex flex-wrap gap-1.5">
        {(["", ...STATUSES] as const).map((s) => (
          <FilterPill key={s || "all"} selected={status === s} onClick={() => { setStatus(s); setCursors([undefined]); }}>
            {s ? t(`admin.finance.payoutStatus.${s}`) : t("common.all")}
          </FilterPill>
        ))}
      </div>
      <DataTable
        columns={columns}
        data={q.data?.items ?? []}
        getRowId={(r) => r.id}
        isLoading={q.isPending}
        error={q.isError && q.error}
        onRetry={() => q.refetch()}
        onClearFilters={status ? () => { setStatus(""); setCursors([undefined]); } : undefined}
        labels={labels}
        pagination={{
          page: cursors.length,
          canPrev: cursors.length > 1,
          canNext: Boolean(q.data?.nextCursor),
          onPrev: () => setCursors((s) => s.slice(0, -1)),
          onNext: () => q.data?.nextCursor && setCursors((s) => [...s, q.data!.nextCursor!]),
        }}
      />
    </div>
  );
}
