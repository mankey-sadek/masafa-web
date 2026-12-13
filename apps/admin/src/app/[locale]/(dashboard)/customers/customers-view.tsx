"use client";

import { ApiError, unwrap, type AdminCustomer, type AdminCustomerDetail } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { GoodwillCredit } from "@/components/goodwill-credit";
import { Badge, Button, Card, CardTitle, DataTable, ErrorState, Input, LoadingState, PageHeader, StatCard } from "@masafa/ui";
import { formatMoney, fmtDate } from "@masafa/utils";
import { Upload, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useTableLabels } from "@/lib/labels";
import { customerMocks } from "./mock-customers";
import { accountMocks, type Account } from "../roles/accounts";

/** حالة حساب الدخول (auth): الحظر يمنع الدخول وينهي كل الجلسات. معرّف العميل هو نفس معرّف الحساب. */
export function AccountStatus({ id }: { id: string }) {
  const t = useTranslations("admin.customers");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const q = useQuery({
    queryKey: ["admin", "account", id, mock],
    queryFn: async (): Promise<Account | null> =>
      mock ? accountMocks.get(id) : (unwrap(await api.GET("/admin/accounts/{id}", { params: { path: { id } } })) as unknown as Account),
  });
  const set = useMutation({
    mutationFn: async (active: boolean) =>
      mock
        ? accountMocks.setActive(id, active)
        : unwrap(await api.PUT("/admin/accounts/{id}/status", { params: { path: { id } }, body: { active, ...(reason.trim() ? { reason: reason.trim() } : {}) } })),
    onSuccess: () => {
      setReason("");
      void qc.invalidateQueries({ queryKey: ["admin", "account", id] });
    },
    onError: (e) => setError(e instanceof ApiError && e.status === 403 ? t("forbidden") : c("error")),
  });
  if (q.isPending || !q.data) return null;
  const active = q.data.isActive;
  const act = () => {
    if (active && !reason.trim()) return setError(t("blockReason"));
    setError(undefined);
    set.mutate(!active);
  };
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <span className="flex items-center gap-2 text-label">
        {t("account")}: <Badge tone={active ? "success" : "danger"}>{active ? t("active") : t("blocked")}</Badge>
      </span>
      {active && <Input aria-label={t("blockReasonLabel")} placeholder={t("blockReasonLabel")} value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-touch text-body" />}
      <div className="flex items-center gap-2">
        <Button size="sm" variant={active ? "danger" : "outline"} disabled={set.isPending} onClick={act}>{active ? t("block") : t("unblock")}</Button>
        {error && <span role="alert" className="text-caption text-danger">{error}</span>}
      </div>
    </div>
  );
}

function CustomerDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useTranslations("admin.customers");
  const g = useTranslations("admin.goodwill");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "customer", id, mock],
    queryFn: async (): Promise<AdminCustomerDetail> =>
      mock ? customerMocks.get(id) : (unwrap(await api.GET("/admin/customers/{id}", { params: { path: { id } } })) as unknown as AdminCustomerDetail),
  });
  return (
    <Card className="flex flex-col gap-3" aria-label={t("details")} role="region">
      <div className="flex items-center justify-between gap-2">
        <CardTitle>{q.data?.fullName ?? t("details")}</CardTitle>
        <Button size="sm" variant="ghost" onClick={onClose}>{t("close")}</Button>
      </div>
      {q.isPending ? (
        <LoadingState label={c("loading")} />
      ) : q.isError ? (
        <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => q.refetch()} error={q.error} />
      ) : (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
            <dt className="text-muted">{t("phone")}</dt><dd dir="ltr" className="text-start">{q.data.phone}</dd>
            <dt className="text-muted">{t("email")}</dt><dd dir="ltr" className="text-start">{q.data.email ?? "—"}</dd>
            <dt className="text-muted">{t("rating")}</dt><dd>{q.data.rating > 0 ? q.data.rating.toFixed(1) : "—"}</dd>
          </dl>
          <h3 className="text-h3 font-semibold">{t("addresses")}</h3>
          {q.data.addresses.length === 0 ? (
            <p className="text-label text-muted">{t("noAddresses")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {q.data.addresses.map((a) => (
                <li key={a.id} className="rounded-md border border-border p-2 text-label">
                  <span className="flex items-center gap-2 font-semibold">{a.label}{a.isDefault && <Badge tone="brand">{t("default")}</Badge>}</span>
                  <span className="text-muted">{[a.area, a.street, a.building && `#${a.building}`, a.floor, a.apartment].filter(Boolean).join("، ")}</span>
                </li>
              ))}
            </ul>
          )}
          <AccountStatus id={id} />
          <section className="flex flex-col gap-2 border-t border-border pt-3">
            <h3 className="font-semibold">{g("title")}</h3>
            <p className="text-caption text-muted">{g("hint")}</p>
            <GoodwillCredit customerId={id} />
          </section>
        </>
      )}
    </Card>
  );
}

/** حالة الحساب في الصف (من auth، مخزنة لكل عميل). */
function StatusCell({ id }: { id: string }) {
  const t = useTranslations("admin.customers");
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "account", id, mock],
    staleTime: 60_000,
    queryFn: async (): Promise<Account | null> =>
      mock ? accountMocks.get(id) : (unwrap(await api.GET("/admin/accounts/{id}", { params: { path: { id } } })) as unknown as Account),
  });
  if (!q.data) return <span className="text-muted">…</span>;
  return <Badge tone={q.data.isActive ? "success" : "danger"}>{q.data.isActive ? t("active") : t("blocked")}</Badge>;
}

/** 010•••••66 كما في التصميم، والرقم كامل في لوحة التفاصيل. */
const maskPhone = (p: string) => {
  const local = p.replace(/^\+20/, "0");
  return local.length > 6 ? `${local.slice(0, 3)}${"•".repeat(local.length - 5)}${local.slice(-2)}` : local;
};

function csv(rows: (string | number)[][], filename: string) {
  const body = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }));
  const el = document.createElement("a");
  el.href = url;
  el.download = filename;
  el.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** التصميم A04: تصدير، الجدول (العميل، الهاتف، التسجيل، الطلبات، الإنفاق، الحالة) وروابط عرض/إيقاف. البحث من الشريط العلوي. */
export function CustomersView({ initialQuery = "" }: { initialQuery?: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const q = initialQuery.trim();
  const [selected, setSelected] = useState<string>();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];

  const list = useQuery({
    queryKey: ["admin", "customers", q, cursor, mock],
    queryFn: async (): Promise<{ items: (AdminCustomer & { ordersCount?: number; totalSpent?: number })[]; nextCursor: string | null }> =>
      mock
        ? customerMocks.list(q)
        : (unwrap(await api.GET("/admin/customers", { params: { query: { q: q || undefined, cursor, limit: 20 } } })) as unknown as { items: AdminCustomer[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
  });

  const stats = useQuery({
    queryKey: ["admin", "customers", "stats", mock],
    retry: false,
    queryFn: async (): Promise<{ total: number; newThisWeek: number; active30d: number | null; walletBalanceTotal: number | null }> =>
      mock ? customerMocks.stats() : (unwrap(await api.GET("/admin/customers/stats")) as never),
  });
  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium" });
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  type Row = NonNullable<typeof list.data>["items"][number];
  const name = (r: Row) => r.fullName ?? r.phone;
  const columns: ColumnDef<Row>[] = [
    { accessorKey: "fullName", header: t("admin.customers.customer"), cell: ({ row }) => <span className="font-semibold">{row.original.fullName ?? "—"}</span> },
    { accessorKey: "phone", header: t("admin.customers.phone"), cell: ({ row }) => <span dir="ltr" className="tabular-nums" title={row.original.phone}>{maskPhone(row.original.phone)}</span> },
    { accessorKey: "createdAt", header: t("admin.customers.joined"), cell: ({ row }) => fmtDate(dateFmt, row.original.createdAt) },
    { id: "orders", header: t("admin.customers.orders"), cell: ({ row }) => (row.original.ordersCount != null ? nf.format(row.original.ordersCount) : "—") },
    { id: "spent", header: t("admin.customers.spent"), cell: ({ row }) => (row.original.totalSpent != null ? formatMoney(row.original.totalSpent, locale as "ar" | "en") : "—") },
    { id: "status", header: t("admin.customers.status"), cell: ({ row }) => <StatusCell id={row.original.id} /> },
    {
      id: "open",
      header: "",
      cell: ({ row }) => (
        <span className="flex gap-3">
          <Link href={`/customers/${row.original.id}`} aria-label={`${t("admin.customers.show")} ${name(row.original)}`} className="text-[13px] font-bold text-link underline underline-offset-4">{t("admin.customers.show")}</Link>
          <Button variant="link" aria-label={`${t("admin.customers.rowBlock")} ${name(row.original)}`} onClick={() => setSelected(row.original.id)}>{t("admin.customers.rowBlock")}</Button>
        </span>
      ),
    },
  ];
  const exportCsv = () =>
    csv(
      [[t("admin.customers.customer"), t("admin.customers.phone"), t("admin.customers.joined")], ...(list.data?.items ?? []).map((r) => [r.fullName ?? "", r.phone, r.createdAt.slice(0, 10)])],
      "customers.csv",
    );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("admin.nav.customers")}
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={!list.data?.items.length}>
            <Upload className="size-[18px]" aria-hidden />
            {t("admin.reports.exportShort")}
          </Button>
        }
      />
      <div className="ms-stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("admin.customers.kpiTotal")} value={stats.data ? nf.format(stats.data.total) : stats.isError ? "—" : "…"} />
        <StatCard label={t("admin.customers.kpiNew")} value={stats.data ? nf.format(stats.data.newThisWeek) : stats.isError ? "—" : "…"} />
        <StatCard label={t("admin.customers.kpiActive")} value={stats.data?.active30d != null ? nf.format(stats.data.active30d) : stats.isPending ? "…" : "—"} />
        <StatCard label={t("admin.customers.kpiWallet")} value={stats.data?.walletBalanceTotal != null ? formatMoney(stats.data.walletBalanceTotal, locale as "ar" | "en") : stats.isPending ? "…" : "—"} />
      </div>
      {q && (
        <div>
          <Link href="/customers" className="ms-glass-flat inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold" aria-label={t("admin.orders.clearSearch")}>
            {q} <X className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}
      <div className={selected ? "grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]" : "flex flex-col"}>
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
        {selected && <CustomerDetail key={selected} id={selected} onClose={() => setSelected(undefined)} />}
      </div>
    </div>
  );
}
