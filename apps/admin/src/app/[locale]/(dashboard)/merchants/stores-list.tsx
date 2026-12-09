"use client";

import { ApiError, unwrap, type StoreReport } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, DataTable, Input } from "@masafa/ui";
import { Store, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { adminMocks } from "@/lib/mocks";
import { bpsToPercent, percentToBps, thisMonth } from "@masafa/utils";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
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
export const storeTone: Record<StoreStatus, NonNullable<BadgeProps["tone"]>> = { DRAFT: "info", ACTIVE: "success", PAUSED: "warning", CLOSED: "danger" };

type Panel = { id: string; mode: "commission" | "view" };

/** لوحة جانبية: «تعديل عمولة X» أو «عرض» (حالة المتجر بسبب). */
function StorePanel({ s, mode, onClose }: { s: AdminStore; mode: Panel["mode"]; onClose: () => void }) {
  const t = useTranslations("admin.merchants");
  const c = useTranslations("common");
  const locale = useLocale();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [pct, setPct] = useState(String(bpsToPercent(s.commissionBps)));
  const [error, setError] = useState<string>();
  const done = () => qc.invalidateQueries({ queryKey: ["admin", "stores"] });
  const name = locale === "ar" ? s.nameAr : s.nameEn;

  const status = useMutation({
    mutationFn: async (next: Exclude<StoreStatus, "DRAFT">) =>
      mock
        ? storeMocks.setStatus(s.id, next)
        : unwrap(await api.PUT("/admin/stores/{storeId}/status", { params: { path: { storeId: s.id } }, body: { status: next, ...(reason.trim() ? { reason: reason.trim() } : {}) } })),
    onSuccess: () => { setReason(""); void done(); },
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
  const saveCommission = (e: FormEvent) => {
    e.preventDefault();
    const v = Number(pct);
    if (!(v >= 0 && v <= 100) || pct === "") return setError(t("commissionRange"));
    setError(undefined);
    commission.mutate(percentToBps(v));
  };

  return (
    <Card className="flex flex-col gap-3 self-start" role="region" aria-label={mode === "commission" ? `${t("editCommissionOf")} ${name}` : name}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[16px] font-bold">{mode === "commission" ? `${t("editCommissionOf")} ${name}` : name}</h2>
        <Button variant="ghost" size="sm" aria-label={c("cancel")} onClick={onClose}><X className="size-4" aria-hidden /></Button>
      </div>
      {mode === "commission" ? (
        <form className="flex flex-col gap-3" onSubmit={saveCommission}>
          <Input label={t("commissionPct")} inputMode="decimal" dir="ltr" value={pct} onChange={(e) => setPct(e.target.value)} />
          <p className="text-caption text-muted">{t("commissionFrom")}</p>
          <Button type="submit" className="w-full" disabled={commission.isPending}>{c("save")}</Button>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-label">
            <dt className="text-muted">{t("status_")}</dt><dd><Badge tone={storeTone[s.status]}>{t(`status.${s.status}`)}</Badge></dd>
            <dt className="text-muted">{t("ownerPhone")}</dt><dd dir="ltr" className="text-start">{s.ownerPhone}</dd>
            {s.phone && <><dt className="text-muted">{t("phone")}</dt><dd dir="ltr" className="text-start">{s.phone}</dd></>}
            <dt className="text-muted">{t("commission")}</dt><dd className="tabular-nums">{bpsToPercent(s.commissionBps)}٪</dd>
          </dl>
          {s.status !== "CLOSED" && <Input label={t("statusReason")} value={reason} onChange={(e) => setReason(e.target.value)} />}
          <div className="flex flex-wrap gap-2">
            {s.status !== "ACTIVE" && <Button disabled={status.isPending} onClick={() => act("ACTIVE")}>{s.status === "DRAFT" ? t("publish") : t("activate")}</Button>}
            {s.status === "ACTIVE" && <Button variant="outline" disabled={status.isPending} onClick={() => act("PAUSED")}>{t("pause")}</Button>}
            {s.status !== "CLOSED" && <Button variant="danger" disabled={status.isPending} onClick={() => act("CLOSED")}>{t("close")}</Button>}
          </div>
        </div>
      )}
      {error && <span role="alert" className="text-caption text-danger">{error}</span>}
      {(status.isSuccess || commission.isSuccess) && !error && <span role="status" className="text-caption text-success">{c("saved")}</span>}
    </Card>
  );
}

/** التصميم A06: جدول المتاجر (صورة، الاسم، الفئة، العمولة، طلبات الشهر، الحالة) وروابط تعديل العمولة/عرض. البحث من الشريط العلوي. */
export function StoresList({ q = "", onAdd }: { q?: string; onAdd?: ReactNode }) {
  const t = useTranslations();
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const [panel, setPanel] = useState<Panel>();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  const month = thisMonth();

  const list = useQuery({
    queryKey: ["admin", "stores", q, cursor, mock],
    queryFn: async (): Promise<{ items: AdminStore[]; nextCursor: string | null }> =>
      mock
        ? storeMocks.list(q)
        : (unwrap(await api.GET("/admin/stores", { params: { query: { q: q || undefined, cursor, limit: 20 } } })) as unknown as { items: AdminStore[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
  });
  // طلبات الشهر من تقرير المتاجر (نفس الفترة)، صفحة واحدة تكفي لمعظم الحالات.
  const monthly = useQuery({
    queryKey: ["admin", "reports", "stores", month, "map", mock],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Record<string, number>> => {
      const page = mock ? await adminMocks.stores() : (unwrap(await api.GET("/admin/reports/stores", { params: { query: { ...month, limit: 100 } } })) as { items: StoreReport[] });
      return Object.fromEntries(page.items.map((r) => [r.storeId!, r.orders ?? 0]));
    },
  });
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  const name = (s: AdminStore) => (locale === "ar" ? s.nameAr : s.nameEn);
  const current = list.data?.items.find((s) => s.id === panel?.id);

  const columns: ColumnDef<AdminStore>[] = [
    {
      accessorKey: "nameAr",
      header: t("admin.merchants.store"),
      cell: ({ row }) => (
        <span className="flex items-center gap-2.5">
          {row.original.logoUrl ? <img src={row.original.logoUrl} alt="" className="size-9 rounded-[8px] object-cover" /> : <span className="flex size-9 items-center justify-center rounded-[8px] bg-[#D1FAE5] text-[#065F46]" aria-hidden><Store className="size-4" /></span>}
          <span className="font-semibold">{name(row.original)}</span>
        </span>
      ),
    },
    { accessorKey: "type", header: t("admin.merchants.category"), cell: ({ row }) => t(`admin.merchants.types.${row.original.type as "OTHER"}`) },
    { accessorKey: "commissionBps", header: t("admin.merchants.commission"), cell: ({ row }) => <span className="tabular-nums">{bpsToPercent(row.original.commissionBps)}٪</span> },
    { id: "monthOrders", header: t("admin.merchants.monthOrders"), cell: ({ row }) => <span className="tabular-nums">{monthly.data ? nf.format(monthly.data[row.original.id] ?? 0) : "…"}</span> },
    { accessorKey: "status", header: t("admin.merchants.status_"), cell: ({ row }) => <Badge tone={storeTone[row.original.status]}>{t(`admin.merchants.status.${row.original.status}`)}</Badge> },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <span className="flex gap-3">
          <Button variant="link" aria-label={`${t("admin.merchants.editCommission")} ${name(row.original)}`} onClick={() => setPanel({ id: row.original.id, mode: "commission" })}>{t("admin.merchants.editCommission")}</Button>
          <Button variant="link" aria-label={`${t("admin.merchants.view")} ${name(row.original)}`} onClick={() => setPanel({ id: row.original.id, mode: "view" })}>{t("admin.merchants.view")}</Button>
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {q && (
        <div>
          <Link href="/merchants" className="ms-glass-flat inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold" aria-label={t("admin.orders.clearSearch")}>
            {q} <X className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}
      {onAdd}
      <div className={current ? "grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]" : "flex flex-col"}>
        <DataTable
          columns={columns}
          data={list.data?.items ?? []}
          getRowId={(r) => r.id}
          isLoading={list.isPending}
          error={list.isError && list.error}
          onRetry={() => list.refetch()}
          labels={labels}
          pagination={{
            page: cursors.length,
            canPrev: cursors.length > 1,
            canNext: Boolean(list.data?.nextCursor),
            onPrev: () => setCursors((s) => s.slice(0, -1)),
            onNext: () => list.data?.nextCursor && setCursors((s) => [...s, list.data!.nextCursor!]),
          }}
        />
        {current && panel && <StorePanel key={`${current.id}-${panel.mode}-${current.status}`} s={current} mode={panel.mode} onClose={() => setPanel(undefined)} />}
      </div>
    </div>
  );
}
