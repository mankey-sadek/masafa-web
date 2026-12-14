"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, DataTable, PageHeader } from "@masafa/ui";
import { lastDays, thisMonth, fmtDate } from "@masafa/utils";
import { Upload } from "lucide-react";
import { accountMocks, type Account } from "../roles/accounts";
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

/** نوع العملية = الخدمة، بأسماء مفهومة. */
const KINDS: Record<string, string> = { payments: "finance", catalog: "merchants", users: "people", auth: "accounts", rides: "pricing", parcels: "pricing", orders: "orders", notifications: "marketing", "admin-reporting": "reports", tracking: "tracking" };
/** وصف مقروء لكل مسار شائع؛ غير كده بنعرض الطريقة والمسار. */
export const AUDIT_ACTIONS: [RegExp, string][] = [
  [/delivery-commission/, "deliveryCommission"],
  [/stores\/[^/]+\/commission/, "commission"],
  [/stores\/[^/]+\/status/, "storeStatus"],
  [/^POST \/v1\/admin\/stores$/, "storeCreate"],
  [/drivers\/[^/]+\/review/, "driverReview"],
  [/fare-rules|parcel-rates|peak-windows/, "pricing"],
  [/zones/, "zones"],
  [/campaigns|templates/, "campaign"],
  [/block|accounts\/[^/]+\/status/, "accountStatus"],
  [/payouts\/[^/]+\/decision/, "payout"],
  [/refund/, "refund"],
  [/credit/, "credit"],
  [/cash-remittance/, "remittance"],
  [/settings/, "settings"],
  [/staff/, "staff"],
  [/offers/, "offer"],
  [/banners/, "banner"],
  [/ad-campaigns|ads/, "ad"],
  [/support/, "support"],
];
const PAGE_SIZE = 50;
const pill = "ms-glass-flat h-9 rounded-full px-3.5 text-label";

function csv(rows: (string | number)[][], filename: string) {
  const body = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }));
  const el = document.createElement("a");
  el.href = url;
  el.download = filename;
  el.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** التصميم A14: فلاتر المستخدم ونوع العملية والفترة، وجدول (الوقت، المستخدم، الدور، العملية، التفاصيل، IP)، وملاحظة القراءة فقط. */
export function AuditView() {
  const t = useTranslations();
  const a = useTranslations("admin.audit");
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const [f, setF] = useState<{ actorId: string; service: string; period: "" | "7" | "month" }>({ actorId: "", service: "", period: "" });
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setF((s) => ({ ...s, [k]: e.target.value }));
    setCursors([undefined]);
  };
  const range = f.period === "7" ? lastDays(7) : f.period === "month" ? thisMonth() : null;

  const team = useQuery({
    queryKey: ["admin", "team", mock],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Account[]> => {
      if (mock) return (await accountMocks.team()).items;
      const lists = await Promise.all((["ADMIN", "SUPPORT"] as const).map(async (role) => (unwrap(await api.GET("/admin/accounts", { params: { query: { role, limit: 100 } } })) as unknown as { items: Account[] }).items));
      return [...new Map(lists.flat().map((x) => [x.id, x])).values()];
    },
  });
  const byId = new Map((team.data ?? []).map((x) => [x.id, x]));

  const query = useQuery({
    queryKey: ["admin", "audit", f, cursor, mock],
    queryFn: async (): Promise<{ items: AuditEntry[]; nextCursor: string | null }> => {
      const q: AuditQuery & { actorId?: string } = { actorId: f.actorId || undefined, service: f.service || undefined, ...(range ?? {}), cursor, limit: PAGE_SIZE };
      if (mock) return fetchMockAudit(q);
      return unwrap(await api.GET("/admin/audit-log", { params: { query: q } })) as unknown as { items: AuditEntry[]; nextCursor: string | null };
    },
    placeholderData: keepPreviousData,
  });

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" });
  const op = (e: AuditEntry) => {
    const hit = AUDIT_ACTIONS.find(([re]) => re.test(e.action));
    return hit ? a(`op.${hit[1]}`) : e.action;
  };
  const summary = (e: AuditEntry) => {
    const body = e.body && typeof e.body === "object" ? Object.entries(e.body as Record<string, unknown>).filter(([, v]) => typeof v !== "object").slice(0, 2).map(([k, v]) => `${k}: ${String(v)}`).join(" · ") : "";
    return body || e.resultId || "—";
  };
  const role = (id: string) => byId.get(id)?.roles.find((r) => r.role === "ADMIN" || r.role === "SUPPORT")?.role as "ADMIN" | "SUPPORT" | undefined;
  const columns: ColumnDef<AuditEntry>[] = [
    { accessorKey: "createdAt", header: a("time"), cell: ({ row }) => <span className="tabular-nums">{fmtDate(dateFmt, row.original.createdAt)}</span> },
    { id: "actor", header: a("actor"), cell: ({ row }) => <span dir="ltr" title={row.original.actorId}>{byId.get(row.original.actorId)?.phone ?? row.original.actorId.slice(0, 8)}</span> },
    { id: "role", header: a("role"), cell: ({ row }) => { const r = role(row.original.actorId); return r ? <Badge tone={r === "ADMIN" ? "brand" : "info"}>{t(`admin.team.roles.${r}`)}</Badge> : <span className="text-muted">—</span>; } },
    { id: "op", header: a("action"), cell: ({ row }) => <span className="block max-w-40 truncate font-semibold" dir="auto" title={row.original.action}>{op(row.original)}</span> },
    {
      id: "details",
      header: a("details"),
      cell: ({ row }) => (
        <details className="max-w-52">
          <summary className="cursor-pointer truncate text-muted" dir="auto">{summary(row.original)}</summary>
          <pre dir="ltr" className="mt-2 max-w-md overflow-auto whitespace-pre-wrap text-caption">
            {JSON.stringify({ action: row.original.action, path: row.original.path, params: row.original.params, body: row.original.body, status: row.original.status, resultId: row.original.resultId }, null, 2)}
          </pre>
        </details>
      ),
    },
    { id: "ip", header: a("ip"), meta: { xlOnly: true }, cell: ({ row }) => <span dir="ltr" className="block max-w-28 truncate font-mono text-caption" title={row.original.ip ?? undefined}>{row.original.ip?.replace(/^::ffff:/, "") ?? "—"}</span> },
  ];
  const exportCsv = () =>
    csv([[a("time"), a("actor"), a("action"), a("details"), a("ip")], ...(query.data?.items ?? []).map((e) => [e.createdAt, byId.get(e.actorId)?.phone ?? e.actorId, op(e), summary(e), e.ip ?? ""])], "audit-log.csv");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("admin.nav.audit")}
        subtitle={a("hint")}
        actions={<Button variant="outline" onClick={exportCsv} disabled={!query.data?.items.length}><Upload className="size-[18px]" aria-hidden />{t("admin.reports.exportShort")}</Button>}
      />
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label={a("actor")} className={pill} value={f.actorId} onChange={set("actorId")}>
          <option value="">{a("allUsers")}</option>
          {(team.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.phone}</option>)}
        </select>
        <select aria-label={a("kind")} className={pill} value={f.service} onChange={set("service")}>
          <option value="">{a("allKinds")}</option>
          {Object.entries(KINDS).map(([svc, k]) => <option key={svc} value={svc}>{a(`kinds.${k}`)}{svc === "parcels" ? ` (${a("parcels")})` : ""}</option>)}
        </select>
        <select aria-label={a("period")} className={pill} value={f.period} onChange={set("period")}>
          <option value="">{a("allTime")}</option>
          <option value="7">{a("last7")}</option>
          <option value="month">{t("common.period.thisMonth")}</option>
        </select>
      </div>
      <DataTable
        columns={columns}
        data={query.data?.items ?? []}
        getRowId={(r) => String(r.id)}
        isLoading={query.isPending}
        error={query.isError && query.error}
        onRetry={() => query.refetch()}
        onClearFilters={Object.values(f).some(Boolean) ? () => { setF({ actorId: "", service: "", period: "" }); setCursors([undefined]); } : undefined}
        labels={labels}
        pagination={{
          page: cursors.length,
          canPrev: cursors.length > 1,
          canNext: Boolean(query.data?.nextCursor),
          onPrev: () => setCursors((c) => c.slice(0, -1)),
          onNext: () => query.data?.nextCursor && setCursors((c) => [...c, query.data!.nextCursor!]),
        }}
      />
      <p className="text-caption text-muted">{a("readOnly")}</p>
    </div>
  );
}
