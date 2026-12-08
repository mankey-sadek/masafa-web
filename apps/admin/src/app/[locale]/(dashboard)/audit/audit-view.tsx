"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, DataTable } from "@masafa/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useTableLabels } from "@/lib/labels";
import { fetchMockAudit } from "./mock-audit";

export interface AuditEntry {
  id: number;
  actorId: string;
  service: string;
  action: string;
  path: string;
  params: Record<string, string>;
  body: unknown;
  status: number;
  resultId: string | null;
  ip: string | null;
  createdAt: string;
}
type Method = "POST" | "PUT" | "PATCH" | "DELETE";
export interface AuditQuery { target?: string; service?: string; method?: Method; from?: string; to?: string; cursor?: string; limit?: number }

const SERVICES = ["auth", "users", "catalog", "orders", "payments", "rides", "parcels", "notifications", "admin-reporting", "tracking"];
const METHODS: Method[] = ["POST", "PUT", "PATCH", "DELETE"];
const PAGE_SIZE = 50;
const field = "min-h-touch rounded-md border border-border bg-surface px-3 text-body font-normal";

export function AuditView() {
  const t = useTranslations();
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const [f, setF] = useState<{ target: string; service: string; method: Method | ""; from: string; to: string }>({ target: "", service: "", method: "", from: "", to: "" });
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setF((s) => ({ ...s, [k]: e.target.value }));
    setCursors([undefined]);
  };

  const query = useQuery({
    queryKey: ["admin", "audit", f, cursor, mock],
    queryFn: async (): Promise<{ items: AuditEntry[]; nextCursor: string | null }> => {
      const q: AuditQuery = {
        target: f.target.trim() || undefined,
        service: f.service || undefined,
        method: f.method || undefined,
        from: f.from || undefined,
        to: f.to || undefined,
        cursor,
        limit: PAGE_SIZE,
      };
      if (mock) return fetchMockAudit(q);
      return unwrap(await api.GET("/admin/audit-log", { params: { query: q } })) as unknown as { items: AuditEntry[]; nextCursor: string | null };
    },
    placeholderData: keepPreviousData,
  });

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" });
  const columns: ColumnDef<AuditEntry>[] = [
    { accessorKey: "createdAt", header: t("admin.audit.time"), cell: ({ row }) => dateFmt.format(new Date(row.original.createdAt)) },
    { accessorKey: "service", header: t("admin.audit.service"), cell: ({ row }) => <span dir="ltr">{row.original.service}</span> },
    {
      accessorKey: "action",
      header: t("admin.audit.action"),
      cell: ({ row }) => {
        const [method, ...rest] = row.original.action.split(" ");
        return (
          <span dir="ltr" className="flex items-center gap-2">
            <Badge tone={method === "DELETE" ? "danger" : method === "POST" ? "info" : "warning"}>{method}</Badge>
            <span className="min-w-32 whitespace-normal break-all font-mono text-caption">{rest.join(" ")}</span>
          </span>
        );
      },
    },
    { accessorKey: "actorId", header: t("admin.audit.actor"), cell: ({ row }) => <span dir="ltr" className="font-mono text-caption" title={row.original.actorId}>{row.original.actorId.slice(0, 8)}</span> },
    { accessorKey: "status", header: t("admin.audit.status"), cell: ({ row }) => <span className="tabular-nums">{row.original.status}</span> },
    {
      id: "details",
      header: t("admin.audit.details"),
      cell: ({ row }) => (
        <details>
          <summary className="cursor-pointer text-link">{t("admin.audit.show")}</summary>
          <pre dir="ltr" className="mt-2 max-w-md overflow-auto whitespace-pre-wrap text-caption">
            {JSON.stringify({ path: row.original.path, params: row.original.params, body: row.original.body, resultId: row.original.resultId, ip: row.original.ip }, null, 2)}
          </pre>
        </details>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 font-bold">{t("admin.nav.audit")}</h1>
        <p className="text-label text-muted">{t("admin.audit.hint")}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <label className="flex flex-col gap-1.5 text-label font-semibold">
          {t("admin.audit.target")}
          <input type="search" dir="ltr" className={field} value={f.target} onChange={set("target")} />
        </label>
        <label className="flex flex-col gap-1.5 text-label font-semibold">
          {t("admin.audit.service")}
          <select className={field} value={f.service} onChange={set("service")}>
            <option value="">{t("common.all")}</option>
            {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-label font-semibold">
          {t("admin.audit.method")}
          <select className={field} value={f.method} onChange={set("method")}>
            <option value="">{t("common.all")}</option>
            {METHODS.map((m) => <option key={m} value={m}>{t(`admin.audit.methods.${m}`)}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-label font-semibold">
          {t("common.from")}
          <input type="date" className={field} value={f.from} max={f.to || undefined} onChange={set("from")} />
        </label>
        <label className="flex flex-col gap-1.5 text-label font-semibold">
          {t("common.to")}
          <input type="date" className={field} value={f.to} min={f.from || undefined} onChange={set("to")} />
        </label>
      </div>
      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        getRowId={(r) => String(r.id)}
        isLoading={query.isPending}
        error={query.isError && query.error}
        onRetry={() => query.refetch()}
        onClearFilters={Object.values(f).some(Boolean) ? () => { setF({ target: "", service: "", method: "", from: "", to: "" }); setCursors([undefined]); } : undefined}
        labels={labels}
        pagination={{
          page: cursors.length,
          canPrev: cursors.length > 1,
          canNext: Boolean(query.data?.nextCursor),
          onPrev: () => setCursors((c) => c.slice(0, -1)),
          onNext: () => query.data?.nextCursor && setCursors((c) => [...c, query.data!.nextCursor!]),
        }}
      />
    </div>
  );
}
