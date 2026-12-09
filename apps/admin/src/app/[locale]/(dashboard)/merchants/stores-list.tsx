"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, CardTitle, DataTable, Input, Select } from "@masafa/ui";
import { bpsToPercent, percentToBps } from "@masafa/utils";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useTableLabels } from "@/lib/labels";
import { storeMocks } from "./mock-stores";

export type StoreStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "CLOSED";
export interface AdminStore {
  id: string;
  nameAr: string;
  nameEn: string;
  type: string;
  status: StoreStatus;
  ownerPhone: string;
  phone: string | null;
  zoneId: string | null;
  commissionBps: number;
  logoUrl: string | null;
  rating: number;
  createdAt: string;
}
const STATUSES: StoreStatus[] = ["DRAFT", "ACTIVE", "PAUSED", "CLOSED"];
export const storeTone: Record<StoreStatus, NonNullable<BadgeProps["tone"]>> = { DRAFT: "info", ACTIVE: "success", PAUSED: "warning", CLOSED: "danger" };

/** إجراءات صف المتجر: النشر/الإيقاف/القفل بسبب، وتعديل العمولة. */
function StoreActions({ s }: { s: AdminStore }) {
  const t = useTranslations("admin.merchants");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pct, setPct] = useState(String(bpsToPercent(s.commissionBps)));
  const [error, setError] = useState<string>();
  const done = () => qc.invalidateQueries({ queryKey: ["admin", "stores"] });

  const status = useMutation({
    mutationFn: async (next: Exclude<StoreStatus, "DRAFT">) =>
      mock
        ? storeMocks.setStatus(s.id, next)
        : unwrap(await api.PUT("/admin/stores/{storeId}/status", { params: { path: { storeId: s.id } }, body: { status: next, ...(reason.trim() ? { reason: reason.trim() } : {}) } })),
    onSuccess: done,
    onError: (e) => setError(e instanceof ApiError && e.status === 409 ? (e.body?.message ?? c("error")) : c("error")),
  });
  const commission = useMutation({
    mutationFn: async (commissionBps: number) =>
      mock ? storeMocks.setCommission(s.id, commissionBps) : unwrap(await api.PUT("/admin/stores/{storeId}/commission", { params: { path: { storeId: s.id } }, body: { commissionBps } })),
    onSuccess: done,
    onError: () => setError(c("error")),
  });

  const act = (next: Exclude<StoreStatus, "DRAFT">) => {
    if (next !== "ACTIVE" && !reason.trim()) return setError(t("reasonRequired"));
    setError(undefined);
    status.mutate(next);
  };
  const saveCommission = () => {
    const v = Number(pct);
    if (!(v >= 0 && v <= 100) || pct === "") return setError(t("commissionRange"));
    setError(undefined);
    commission.mutate(percentToBps(v));
  };

  if (!open) return <Button size="sm" variant="outline" aria-label={`${t("manage")} ${s.nameAr}`} onClick={() => setOpen(true)}>{t("manage")}</Button>;
  return (
    <div className="flex min-w-64 flex-col gap-2">
      <Input aria-label={t("statusReason")} placeholder={t("statusReason")} value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-touch text-body" />
      <div className="flex flex-wrap gap-1">
        {s.status !== "ACTIVE" && <Button size="sm" variant="primary" disabled={status.isPending} onClick={() => act("ACTIVE")}>{s.status === "DRAFT" ? t("publish") : t("activate")}</Button>}
        {s.status === "ACTIVE" && <Button size="sm" variant="outline" disabled={status.isPending} onClick={() => act("PAUSED")}>{t("pause")}</Button>}
        {s.status !== "CLOSED" && <Button size="sm" variant="danger" disabled={status.isPending} onClick={() => act("CLOSED")}>{t("close")}</Button>}
      </div>
      <div className="flex items-end gap-2">
        <div className="w-28">
          <Input label={`${t("commission")} (${c("percent")})`} inputMode="decimal" dir="ltr" value={pct} onChange={(e) => setPct(e.target.value)} className="min-h-touch text-body" />
        </div>
        <Button size="sm" disabled={commission.isPending} onClick={saveCommission}>{c("save")}</Button>
      </div>
      {error && <span role="alert" className="text-caption text-danger">{error}</span>}
      {(status.isSuccess || commission.isSuccess) && !error && <span role="status" className="text-caption text-success">{c("saved")}</span>}
    </div>
  );
}

export function StoresList() {
  const t = useTranslations();
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StoreStatus | "">("");
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  useEffect(() => {
    const next = search.trim();
    if (next === q) return;
    const id = setTimeout(() => { setQ(next); setCursors([undefined]); }, 300);
    return () => clearTimeout(id);
  }, [search, q]);

  const list = useQuery({
    queryKey: ["admin", "stores", q, status, cursor, mock],
    queryFn: async (): Promise<{ items: AdminStore[]; nextCursor: string | null }> =>
      mock
        ? storeMocks.list(q, status || undefined)
        : (unwrap(await api.GET("/admin/stores", { params: { query: { q: q || undefined, status: status || undefined, cursor, limit: 20 } } })) as unknown as { items: AdminStore[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
  });

  const columns: ColumnDef<AdminStore>[] = [
    {
      accessorKey: "nameAr",
      header: t("admin.merchants.store"),
      cell: ({ row }) => (
        <span className="flex items-center gap-2">
          {row.original.logoUrl ? <img src={row.original.logoUrl} alt="" className="size-8 rounded-sm object-cover" /> : <span className="size-8 rounded-sm bg-surface-muted" aria-hidden />}
          <span className="flex flex-col">
            <span className="font-semibold">{locale === "ar" ? row.original.nameAr : row.original.nameEn}</span>
            <span className="text-caption text-muted">{t(`admin.merchants.types.${row.original.type as "OTHER"}`)}</span>
          </span>
        </span>
      ),
    },
    { accessorKey: "status", header: t("admin.merchants.status_"), cell: ({ row }) => <Badge tone={storeTone[row.original.status]}>{t(`admin.merchants.status.${row.original.status}`)}</Badge> },
    { accessorKey: "ownerPhone", header: t("admin.merchants.ownerPhone"), cell: ({ row }) => <span dir="ltr">{row.original.ownerPhone}</span> },
    { accessorKey: "commissionBps", header: t("admin.merchants.commission"), cell: ({ row }) => <span className="tabular-nums">{bpsToPercent(row.original.commissionBps)}٪</span> },
    { id: "actions", header: "", cell: ({ row }) => <StoreActions key={`${row.original.id}-${row.original.status}`} s={row.original} /> },
  ];

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <CardTitle>{t("admin.merchants.storesTitle")}</CardTitle>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-label font-semibold">
            {t("admin.merchants.search")}
            <input type="search" className="min-h-touch rounded-md border border-border bg-surface px-3 text-body font-normal" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <div className="w-44">
            <Select label={t("admin.merchants.status_")} value={status} onChange={(e) => { setStatus(e.target.value as StoreStatus | ""); setCursors([undefined]); }}>
              <option value="">{t("common.all")}</option>
              {STATUSES.map((s) => <option key={s} value={s}>{t(`admin.merchants.status.${s}`)}</option>)}
            </Select>
          </div>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={list.data?.items ?? []}
        getRowId={(r) => r.id}
        isLoading={list.isPending}
        error={list.isError && list.error}
        onRetry={() => list.refetch()}
        onClearFilters={search || status ? () => { setSearch(""); setStatus(""); setCursors([undefined]); } : undefined}
        labels={labels}
        pagination={{
          page: cursors.length,
          canPrev: cursors.length > 1,
          canNext: Boolean(list.data?.nextCursor),
          onPrev: () => setCursors((s) => s.slice(0, -1)),
          onNext: () => list.data?.nextCursor && setCursors((s) => [...s, list.data!.nextCursor!]),
        }}
      />
    </Card>
  );
}
