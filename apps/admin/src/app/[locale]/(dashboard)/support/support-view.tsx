"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, DataTable, ErrorState, FilterPill, Input, LoadingState, PageHeader } from "@masafa/ui";
import { orderRef, fmtDate } from "@masafa/utils";
import type { ColumnDef } from "@tanstack/react-table";
import { Link } from "@/i18n/navigation";
import { useTableLabels } from "@/lib/labels";
import { NameCell } from "../reports/reports-view";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { supportMocks } from "./mock-support";

export type TicketStatus = "OPEN" | "PENDING_USER" | "RESOLVED" | "CLOSED";
export type TicketCategory = "ORDER" | "RIDE" | "PARCEL" | "PAYMENT" | "ACCOUNT" | "OTHER";
export type TicketApp = "CUSTOMER" | "DRIVER" | "MERCHANT";
export interface Ticket {
  id: string;
  number: number;
  accountId: string;
  app: TicketApp;
  category: TicketCategory;
  subject: string;
  jobType: "order" | "ride" | "parcel" | null;
  jobId: string | null;
  status: TicketStatus;
  assignedTo: string | null;
  lastMessageAt: string;
  createdAt: string;
  resolvedAt: string | null;
  priority?: Priority;
  jobNumber?: number | null;
  orderId?: string | null;
  orderNumber?: number | null;
}
export type Priority = "LOW" | "NORMAL" | "HIGH";
export interface TicketMessage { id: number; authorRole: "USER" | "AGENT"; authorId: string | null; body: string; createdAt: string }
export interface TicketDetail extends Ticket { messages: TicketMessage[] }

const tone: Record<TicketStatus, NonNullable<BadgeProps["tone"]>> = { OPEN: "info", PENDING_USER: "info", RESOLVED: "success", CLOSED: "neutral" };
const POLL_MS = 15_000;

function TicketPanel({ id, selfId }: { id: string; selfId: string }) {
  const t = useTranslations("admin.support");
  const c = useTranslations("common");
  const locale = useLocale();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [reply, setReply] = useState("");
  const q = useQuery({
    queryKey: ["admin", "ticket", id, mock],
    queryFn: async (): Promise<TicketDetail> =>
      mock ? supportMocks.get(id) : (unwrap(await api.GET("/admin/support/tickets/{id}", { params: { path: { id } } })) as unknown as TicketDetail),
    refetchInterval: POLL_MS,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "ticket", id] });
    void qc.invalidateQueries({ queryKey: ["admin", "tickets"] });
  };
  const send = useMutation({
    mutationFn: async (body: string) =>
      mock ? supportMocks.reply(id, body, selfId) : unwrap(await api.POST("/admin/support/tickets/{id}/messages", { params: { path: { id } }, body: { body } })),
    onSuccess: () => {
      setReply("");
      refresh();
    },
  });
  const status = useMutation({
    mutationFn: async (s: "OPEN" | "RESOLVED" | "CLOSED") =>
      mock ? supportMocks.setStatus(id, s) : unwrap(await api.PUT("/admin/support/tickets/{id}/status", { params: { path: { id } }, body: { status: s } })),
    onSuccess: refresh,
  });
  const priority = useMutation({
    mutationFn: async (p: Priority) =>
      mock ? supportMocks.setPriority(id, p) : unwrap(await api.PUT("/admin/support/tickets/{id}/priority", { params: { path: { id } }, body: { priority: p } })),
    onSuccess: refresh,
  });
  const assign = useMutation({
    mutationFn: async () =>
      mock ? supportMocks.assign(id, selfId) : unwrap(await api.PUT("/admin/support/tickets/{id}/assign", { params: { path: { id } }, body: { agentId: "me" } })),
    onSuccess: refresh,
  });

  if (q.isPending) return <Card><LoadingState label={c("loading")} /></Card>;
  if (q.isError) return <Card><ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => q.refetch()} error={q.error} /></Card>;
  const tk = q.data;
  const fmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" });
  const closed = tk.status === "CLOSED";
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (reply.trim()) send.mutate(reply.trim());
  };

  const ref = tk.orderNumber ?? tk.jobNumber;
  return (
    <Card className="flex flex-col gap-3 self-start" role="region" aria-label={t("ticket", { n: tk.number })}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-[16px] font-bold"><span dir="ltr">T-{tk.number}</span> · {tk.subject}</h2>
        <PriorityBadge p={tk.priority} />
      </div>
      <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
        <Badge tone={tone[tk.status]}>{t(`status.${tk.status}`)}</Badge>
        {t(`app.${tk.app}`)} · {t(`category.${tk.category}`)}
        {ref != null && <span dir="ltr">{orderRef(ref)}</span>}
        · {tk.assignedTo ? (tk.assignedTo === selfId ? t("assignedToMe") : t("assignedToOther")) : t("unassigned")}
      </span>
      <ol className="flex max-h-[24rem] flex-col gap-2 overflow-auto" aria-label={t("messages")}>
        {tk.messages.map((m) => (
          <li key={m.id} className={m.authorRole === "AGENT" ? "max-w-[85%] self-end rounded-[16px] rounded-ee-[4px] bg-[#111] px-3 py-2 text-white" : "max-w-[85%] self-start rounded-[16px] rounded-es-[4px] bg-white/80 px-3 py-2 shadow-e1"}>
            <p className="whitespace-pre-wrap text-[14px]">{m.body}</p>
            <span className={`text-[11px] ${m.authorRole === "AGENT" ? "text-white/70" : "text-muted"}`}>{m.authorRole === "AGENT" ? t("agent") : t("user")} · {fmtDate(fmt, m.createdAt)}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        {tk.orderNumber != null && <Link href={`/orders?q=${tk.orderNumber}`} className="ms-glass-flat inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-medium">{t("fullRefund")}</Link>}
        {tk.assignedTo !== selfId && <Button size="sm" variant="outline" disabled={assign.isPending} onClick={() => assign.mutate()}>{t("assignMe")}</Button>}
        {tk.status !== "RESOLVED" && !closed && <Button size="sm" variant="outline" disabled={status.isPending} onClick={() => status.mutate("RESOLVED")}>{t("resolve")}</Button>}
        {!closed && <Button size="sm" variant="ghost" disabled={status.isPending} onClick={() => status.mutate("CLOSED")}>{t("close")}</Button>}
        {(closed || tk.status === "RESOLVED") && <Button size="sm" variant="outline" disabled={status.isPending} onClick={() => status.mutate("OPEN")}>{t("reopen")}</Button>}
      </div>
      <label className="flex items-center justify-between gap-2 text-label">
        {t("priorityLabel")}
        <select className="ms-glass-flat h-8 rounded-full px-3 text-[13px]" value={tk.priority ?? "NORMAL"} disabled={priority.isPending} onChange={(e) => priority.mutate(e.target.value as Priority)}>
          {(["HIGH", "NORMAL", "LOW"] as const).map((p) => <option key={p} value={p}>{t(`priority.${p}`)}</option>)}
        </select>
      </label>
      {!closed ? (
        <form className="flex items-end gap-2" onSubmit={submit}>
          <div className="flex-1">
            <Input label={t("reply")} value={reply} maxLength={2000} onChange={(e) => setReply(e.target.value)} />
          </div>
          <Button type="submit" disabled={send.isPending || !reply.trim()}>{t("send")}</Button>
          {send.isError && <span role="alert" className="text-caption text-danger">{c("error")}</span>}
        </form>
      ) : (
        <p className="text-label text-muted">{t("closedHint")}</p>
      )}
    </Card>
  );
}

const PRIORITY_TONE: Record<Priority, NonNullable<BadgeProps["tone"]>> = { HIGH: "danger", NORMAL: "warning", LOW: "neutral" };
function PriorityBadge({ p }: { p?: Priority }) {
  const t = useTranslations("admin.support");
  return <Badge tone={PRIORITY_TONE[p ?? "NORMAL"]}>{t(`priority.${p ?? "NORMAL"}`)}</Badge>;
}

/** «منذ ٥ د» */
function useAgo() {
  const locale = useLocale();
  const rtf = new Intl.RelativeTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { numeric: "auto", style: "short" });
  return (iso: string) => {
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (min < 60) return rtf.format(-min, "minute");
    if (min < 48 * 60) return rtf.format(-Math.round(min / 60), "hour");
    return rtf.format(-Math.round(min / 1440), "day");
  };
}

const PILLS: (TicketStatus | "")[] = ["OPEN", "PENDING_USER", "CLOSED", ""];

/** التصميم A11: كبسولات الحالة، جدول التذاكر (التذكرة، العميل، الموضوع، الطلب، الأولوية، منذ، الحالة)، ولوحة محادثة جانبية. */
export function SupportView({ selfId }: { selfId: string }) {
  const t = useTranslations();
  const labels = useTableLabels();
  const ago = useAgo();
  const { api, mock } = useApi();
  const [status, setStatus] = useState<TicketStatus | "">("OPEN");
  const [selected, setSelected] = useState<string>();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];

  const list = useQuery({
    queryKey: ["admin", "tickets", status, cursor, mock],
    queryFn: async (): Promise<{ items: Ticket[]; nextCursor: string | null }> =>
      mock
        ? supportMocks.list({ status: status || undefined }, selfId)
        : (unwrap(await api.GET("/admin/support/tickets", { params: { query: { status: status || undefined, cursor, limit: 30 } } })) as unknown as { items: Ticket[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
    refetchInterval: POLL_MS,
  });
  const cols: ColumnDef<Ticket>[] = [
    { id: "n", header: t("admin.support.ticketCol"), cell: ({ row }) => <span dir="ltr" className="font-bold">T-{row.original.number}</span> },
    { id: "who", header: t("admin.support.customerCol"), cell: ({ row }) => <NameCell kind={row.original.app === "DRIVER" ? "driver" : "customer"} id={row.original.accountId} /> },
    {
      id: "subject",
      header: t("admin.support.subjectCol"),
      cell: ({ row }) => (
        <button type="button" className="text-start font-semibold hover:text-link" aria-current={selected === row.original.id} onClick={() => setSelected(row.original.id)}>
          {row.original.subject}
        </button>
      ),
    },
    { id: "order", header: t("admin.support.orderCol"), cell: ({ row }) => { const r = row.original.orderNumber ?? row.original.jobNumber; return r != null ? <span dir="ltr">{orderRef(r)}</span> : <span className="text-muted">—</span>; } },
    { id: "priority", header: t("admin.support.priorityLabel"), cell: ({ row }) => <PriorityBadge p={row.original.priority} /> },
    { id: "ago", header: t("admin.support.agoCol"), cell: ({ row }) => <span className="text-muted">{ago(row.original.createdAt)}</span> },
    { id: "status", header: t("admin.support.statusLabel"), cell: ({ row }) => <Badge tone={tone[row.original.status]}>{t(`admin.support.status.${row.original.status}`)}</Badge> },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("admin.nav.support")} />
      <div role="group" aria-label={t("admin.support.statusLabel")} className="flex flex-wrap gap-1.5">
        {PILLS.map((s) => (
          <FilterPill key={s || "all"} selected={status === s} onClick={() => { setStatus(s); setCursors([undefined]); }}>
            {s ? t(`admin.support.pill.${s}`) : t("common.all")}
          </FilterPill>
        ))}
      </div>
      <div className={selected ? "grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]" : "flex flex-col"}>
        <DataTable
          columns={cols}
          data={list.data?.items ?? []}
          getRowId={(r) => r.id}
          isLoading={list.isPending}
          error={list.isError && list.error}
          onRetry={() => list.refetch()}
          onClearFilters={status ? () => { setStatus(""); setCursors([undefined]); } : undefined}
          labels={labels}
          pagination={{
            page: cursors.length,
            canPrev: cursors.length > 1,
            canNext: Boolean(list.data?.nextCursor),
            onPrev: () => setCursors((x) => x.slice(0, -1)),
            onNext: () => list.data?.nextCursor && setCursors((x) => [...x, list.data!.nextCursor!]),
          }}
        />
        {selected && <TicketPanel key={selected} id={selected} selfId={selfId} />}
      </div>
    </div>
  );
}
