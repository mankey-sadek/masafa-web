"use client";

import { ORDER_STATUS_TONE, unwrap, type CursorPage, type OrderView } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, DataTable } from "@masafa/ui";
import { formatMoney, orderRef, fmtDate } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { useTableLabels } from "@/lib/labels";
import { AUDIT_ACTIONS, type AuditEntry } from "@/app/[locale]/(dashboard)/audit/audit-view";
import { fetchMockAudit } from "@/app/[locale]/(dashboard)/audit/mock-audit";
import { fetchMockJobs, fetchMockOrders } from "@/app/[locale]/(dashboard)/orders/mock-orders";
import { NameCell } from "@/app/[locale]/(dashboard)/reports/reports-view";
import { supportMocks } from "@/app/[locale]/(dashboard)/support/mock-support";
import type { Ticket } from "@/app/[locale]/(dashboard)/support/support-view";

export function Crumbs({ parent, href, current }: { parent: string; href: string; current: ReactNode }) {
  return (
    <nav aria-label="breadcrumb" className="flex items-center gap-1 text-label text-muted">
      <Link href={href} className="text-link underline underline-offset-4">{parent}</Link>
      <ChevronLeft className="size-3.5 ltr:rotate-180" aria-hidden />
      <span>{current}</span>
    </nav>
  );
}

/** دائرة الحرف الأول للاسم. */
export function Avatar({ name, size = 80 }: { name: string | null | undefined; size?: number }) {
  return (
    <span aria-hidden className="grid place-items-center rounded-full bg-[rgba(52,211,153,.2)] font-bold text-[var(--ms-mint-700)]" style={{ width: size, height: size, fontSize: size * 0.32 }}>
      {(name ?? "؟").trim().charAt(0) || "؟"}
    </span>
  );
}

export interface ProfileJob { key: string; kind: "orders" | "rides" | "parcels" | "errands" | "bills"; id?: string; number: number; status: string; storeId?: string; total: number; createdAt: string; customerId?: string }
const TONE: Record<string, "info" | "warning" | "success" | "brand" | "danger" | "neutral"> = {
  REQUESTED: "info", CREATED: "info", ASSIGNED: "brand", DRIVER_ARRIVED: "brand", IN_PROGRESS: "brand", IN_TRANSIT: "brand",
  COMPLETED: "success", DELIVERED: "success", CANCELLED: "danger", NO_DRIVER_FOUND: "danger", DELIVERY_FAILED: "warning", RETURNED: "neutral",
};
/** «اتسوقلي» و«ادفعلي» طرود بنوع مختلف، ولكل منهما صفحة تفاصيل. */
const PARCEL_JOB: Record<string, "errands" | "bills"> = { ERRAND: "errands", BILL: "bills" };
type RawJob = { id: string; number: number; status: string; total: number; createdAt?: string; requestedAt?: string; customerId?: string; kind?: string; serviceKind?: string };

/** أحدث مهام العميل أو المندوب في الخدمات الثلاث (أول صفحة من كل خدمة).  */
export function useProfileJobs(by: { customerId?: string; driverId?: string }) {
  const { api, mock } = useApi();
  return useQuery({
    queryKey: ["admin", "profile-jobs", by, mock],
    queryFn: async (): Promise<ProfileJob[]> => {
      const query = { ...by, limit: 20 };
      const [orders, rides, parcels] = await Promise.allSettled([
        mock ? fetchMockOrders(query) : (unwrap(await api.GET("/admin/orders", { params: { query } })) as unknown as CursorPage<OrderView>),
        mock ? fetchMockJobs("rides", query) : unwrap(await api.GET("/admin/rides", { params: { query } })) as unknown as { items: RawJob[] },
        mock ? fetchMockJobs("parcels", query) : unwrap(await api.GET("/admin/parcels", { params: { query } })) as unknown as { items: RawJob[] },
      ]);
      const rows: ProfileJob[] = [];
      if (orders.status === "fulfilled") rows.push(...orders.value.items.map((o) => ({ key: `o:${o.id}`, kind: "orders" as const, number: o.number, status: o.status, storeId: o.storeId, total: o.totals.total, createdAt: o.createdAt, customerId: o.customerId })));
      if (rides.status === "fulfilled") rows.push(...(rides.value.items as RawJob[]).map((r) => ({ key: `r:${r.id}`, kind: "rides" as const, number: r.number, status: r.status, total: r.total, createdAt: r.createdAt ?? r.requestedAt ?? "", customerId: r.customerId })));
      if (parcels.status === "fulfilled") rows.push(...(parcels.value.items as RawJob[]).map((r) => ({ key: `p:${r.id}`, id: r.id, kind: PARCEL_JOB[r.serviceKind ?? r.kind ?? ""] ?? ("parcels" as const), number: r.number, status: r.status, total: r.total, createdAt: r.createdAt ?? r.requestedAt ?? "", customerId: r.customerId })));
      return rows.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
    },
  });
}

export function JobsTable({ jobs, loading, error, onRetry, extra }: { jobs: ProfileJob[]; loading: boolean; error?: unknown; onRetry?: () => void; extra?: ColumnDef<ProfileJob>[] }) {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const labels = useTableLabels();
  const date = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short" });
  const columns: ColumnDef<ProfileJob>[] = [
    { id: "ref", header: t("admin.profile.job"), cell: ({ row }) => row.original.kind === "orders" ? <Link href={`/orders/${row.original.number}`} className="font-bold" dir="ltr">{orderRef(row.original.number)}</Link> : (row.original.kind === "errands" || row.original.kind === "bills") && row.original.id ? <Link href={`/${row.original.kind}/${row.original.id}`} className="font-bold" dir="ltr">{orderRef(row.original.number)}</Link> : <span className="font-bold" dir="ltr">{orderRef(row.original.number)}</span> },
    { id: "service", header: t("admin.profile.service"), cell: ({ row }) => t(`admin.profile.kind.${row.original.kind}`) },
    { id: "store", header: t("admin.profile.store"), cell: ({ row }) => (row.original.storeId ? <NameCell kind="store" id={row.original.storeId} /> : <span className="text-muted">—</span>) },
    ...(extra ?? []),
    { id: "total", header: t("orders.total"), cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.total, locale)}</span> },
    {
      id: "status",
      header: t("orders.status_"),
      cell: ({ row }) => {
        const s = row.original.status;
        return row.original.kind === "orders" ? <Badge tone={ORDER_STATUS_TONE[s as OrderView["status"]]}>{t(`orders.status.${s}`)}</Badge> : <Badge tone={TONE[s] ?? "neutral"}>{t(`admin.orders.jobStatus.${s}`)}</Badge>;
      },
    },
    { id: "date", header: t("admin.profile.date"), cell: ({ row }) => <span className="tabular-nums text-muted">{fmtDate(date, row.original.createdAt)}</span> },
  ];
  return <DataTable columns={columns} data={jobs} getRowId={(r) => r.key} isLoading={loading} error={error as Error | false | undefined} onRetry={onRetry} labels={labels} />;
}

export function TicketsTable({ accountId }: { accountId: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "profile-tickets", accountId, mock],
    queryFn: async (): Promise<Ticket[]> =>
      (mock ? await supportMocks.list({}, "") : (unwrap(await api.GET("/admin/support/tickets", { params: { query: { accountId, limit: 50 } } })) as unknown as { items: Ticket[] })).items.slice(0, mock ? 2 : 50) as Ticket[],
  });
  const date = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short" });
  const columns: ColumnDef<Ticket>[] = [
    { id: "n", header: t("admin.support.ticketCol"), cell: ({ row }) => <Link href={`/support?ticket=${row.original.id}`} className="font-bold">T-{row.original.number}</Link> },
    { accessorKey: "subject", header: t("admin.support.subjectCol") },
    { id: "status", header: t("orders.status_"), cell: ({ row }) => <Badge tone={row.original.status === "OPEN" ? "warning" : row.original.status === "CLOSED" || row.original.status === "RESOLVED" ? "success" : "info"}>{t(`admin.support.status.${row.original.status}`)}</Badge> },
    { id: "date", header: t("admin.profile.date"), cell: ({ row }) => <span className="tabular-nums text-muted">{fmtDate(date, row.original.createdAt)}</span> },
  ];
  return <DataTable columns={columns} data={q.data ?? []} getRowId={(r) => r.id} isLoading={q.isPending} error={q.isError && q.error} onRetry={() => q.refetch()} labels={labels} />;
}

/** سجل الإجراءات الإدارية على الحساب (سجل العمليات مفلتر بمعرّفه). */
export function AccountLog({ target }: { target: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "profile-audit", target, mock],
    queryFn: async (): Promise<AuditEntry[]> =>
      (mock ? await fetchMockAudit({ limit: 3 }) : (unwrap(await api.GET("/admin/audit-log", { params: { query: { target, limit: 50 } } })) as unknown as { items: AuditEntry[] })).items,
  });
  const dt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" });
  const op = (e: AuditEntry) => { const hit = AUDIT_ACTIONS.find(([re]) => re.test(e.action)); return hit ? t(`admin.audit.op.${hit[1]}`) : e.action; };
  const columns: ColumnDef<AuditEntry>[] = [
    { id: "time", header: t("admin.audit.time"), cell: ({ row }) => <span className="tabular-nums">{fmtDate(dt, row.original.createdAt)}</span> },
    { id: "op", header: t("admin.audit.action"), cell: ({ row }) => <span className="font-semibold">{op(row.original)}</span> },
    { id: "actor", header: t("admin.audit.actor"), cell: ({ row }) => <span dir="ltr" className="text-muted">{row.original.actorId.slice(0, 8)}</span> },
  ];
  return <DataTable columns={columns} data={q.data ?? []} getRowId={(r) => String(r.id)} isLoading={q.isPending} error={q.isError && q.error} onRetry={() => q.refetch()} labels={labels} />;
}
