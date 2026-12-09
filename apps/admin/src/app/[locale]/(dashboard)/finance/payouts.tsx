"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, CardTitle, DataTable, Input, Select , Segmented } from "@masafa/ui";
import { formatMoney } from "@masafa/utils";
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

function Actions({ p }: { p: Payout }) {
  const t = useTranslations("admin.finance");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const decide = useMutation({
    mutationFn: async (decision: Decision) =>
      mock
        ? financeMocks.decide(p.id, decision, note.trim() || undefined)
        : unwrap(await api.POST("/admin/payouts/{payoutId}/decision", { params: { path: { payoutId: p.id } }, body: { decision, ...(note.trim() ? { note: note.trim() } : {}) } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "payouts"] }),
    onError: (e) => setError(e instanceof ApiError && e.status === 409 ? t("invalidTransition") : c("error")),
  });
  const run = (d: Decision) => {
    if (d === "REJECT" && !note.trim()) return setError(t("rejectReason"));
    setError(undefined);
    decide.mutate(d);
  };
  if (p.status === "PAID" || p.status === "REJECTED") return <span className="text-caption text-muted">{p.note ?? "—"}</span>;
  return (
    <div className="flex min-w-56 flex-col gap-2">
      <Input aria-label={t("note")} placeholder={p.status === "APPROVED" ? t("transferRef") : t("note")} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-touch text-body" />
      <div className="flex flex-wrap gap-1">
        {p.status === "REQUESTED" && <Button size="sm" disabled={decide.isPending} onClick={() => run("APPROVE")}>{t("approvePayout")}</Button>}
        {p.status === "APPROVED" && <Button size="sm" variant="primary" disabled={decide.isPending} onClick={() => run("MARK_PAID")}>{t("markPaid")}</Button>}
        <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => run("REJECT")}>{t("rejectPayout")}</Button>
      </div>
      {error && <span role="alert" className="text-caption text-danger">{error}</span>}
    </div>
  );
}

/** طلبات السحب من المناديب وأصحاب المتاجر: اعتماد ثم تأكيد التحويل، أو رفض بسبب. */
export function Payouts() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const [status, setStatus] = useState<PayoutStatus | "">("REQUESTED");
  const [ownerType, setOwnerType] = useState<"" | "DRIVER" | "STORE">("");
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];

  const q = useQuery({
    queryKey: ["admin", "payouts", status, ownerType, cursor, mock],
    queryFn: async (): Promise<{ items: Payout[]; nextCursor: string | null }> =>
      mock
        ? financeMocks.payouts(status || undefined, ownerType || undefined)
        : (unwrap(await api.GET("/admin/payouts", { params: { query: { status: status || undefined, ownerType: ownerType || undefined, cursor, limit: 20 } } })) as unknown as { items: Payout[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
  });

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" });
  const columns: ColumnDef<Payout>[] = [
    { accessorKey: "createdAt", header: t("admin.finance.requestedAt"), cell: ({ row }) => dateFmt.format(new Date(row.original.createdAt)) },
    {
      accessorKey: "ownerId",
      header: t("admin.finance.owner"),
      cell: ({ row }) => (
        <span className="flex flex-col">
          <span>{t(`admin.finance.ownerType.${row.original.ownerType}`)}</span>
          <span dir="ltr" className="font-mono text-caption text-muted" title={row.original.ownerId}>…{row.original.ownerId.slice(-6)}</span>
        </span>
      ),
    },
    { accessorKey: "amount", header: t("admin.finance.amount"), cell: ({ row }) => <span className="font-semibold tabular-nums">{formatMoney(row.original.amount, locale)}</span> },
    {
      accessorKey: "method",
      header: t("admin.finance.method"),
      cell: ({ row }) => (
        <span className="flex flex-col">
          <span>{t(`admin.finance.methods.${row.original.method}`)}</span>
          <span dir="ltr" className="text-caption text-muted">{Object.values(row.original.destination ?? {}).filter((v) => typeof v === "string" || typeof v === "number").join(" · ")}</span>
        </span>
      ),
    },
    { accessorKey: "status", header: t("admin.finance.status"), cell: ({ row }) => <Badge tone={tone[row.original.status]}>{t(`admin.finance.payoutStatus.${row.original.status}`)}</Badge> },
    { id: "actions", header: t("admin.finance.decision"), cell: ({ row }) => <Actions p={row.original} /> },
  ];

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <CardTitle>{t("admin.finance.payoutsTitle")}</CardTitle>
        <div className="flex flex-wrap gap-3">
          <Segmented
            className="self-end"
            label={t("admin.finance.status")}
            value={status}
            onChange={(v) => { setStatus(v); setCursors([undefined]); }}
            options={[{ value: "" as PayoutStatus | "", label: t("common.all") }, ...STATUSES.map((s) => ({ value: s as PayoutStatus | "", label: t(`admin.finance.payoutStatus.${s}`) }))]}
          />
          <div className="w-44">
            <Select label={t("admin.finance.owner")} value={ownerType} onChange={(e) => { setOwnerType(e.target.value as "" | "DRIVER" | "STORE"); setCursors([undefined]); }}>
              <option value="">{t("common.all")}</option>
              <option value="DRIVER">{t("admin.finance.ownerType.DRIVER")}</option>
              <option value="STORE">{t("admin.finance.ownerType.STORE")}</option>
            </Select>
          </div>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={q.data?.items ?? []}
        getRowId={(r) => r.id}
        isLoading={q.isPending}
        error={q.isError && q.error}
        onRetry={() => q.refetch()}
        onClearFilters={status || ownerType ? () => { setStatus(""); setOwnerType(""); setCursors([undefined]); } : undefined}
        labels={labels}
        pagination={{
          page: cursors.length,
          canPrev: cursors.length > 1,
          canNext: Boolean(q.data?.nextCursor),
          onPrev: () => setCursors((s) => s.slice(0, -1)),
          onNext: () => q.data?.nextCursor && setCursors((s) => [...s, q.data!.nextCursor!]),
        }}
      />
    </Card>
  );
}
