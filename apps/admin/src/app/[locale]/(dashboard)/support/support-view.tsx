"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, EmptyState, ErrorState, LoadingState, NoResultsState, Select, Textarea } from "@masafa/ui";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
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
}
export interface TicketMessage { id: number; authorRole: "USER" | "AGENT"; authorId: string | null; body: string; createdAt: string }
export interface TicketDetail extends Ticket { messages: TicketMessage[] }

const STATUSES: TicketStatus[] = ["OPEN", "PENDING_USER", "RESOLVED", "CLOSED"];
const CATEGORIES: TicketCategory[] = ["ORDER", "RIDE", "PARCEL", "PAYMENT", "ACCOUNT", "OTHER"];
const APPS: TicketApp[] = ["CUSTOMER", "DRIVER", "MERCHANT"];
const tone: Record<TicketStatus, NonNullable<BadgeProps["tone"]>> = { OPEN: "brand", PENDING_USER: "info", RESOLVED: "success", CLOSED: "neutral" };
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

  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("ticket", { n: tk.number })}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="text-h3 font-semibold">#{tk.number} · {tk.subject}</span>
          <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
            <Badge tone={tone[tk.status]}>{t(`status.${tk.status}`)}</Badge>
            {t(`app.${tk.app}`)} · {t(`category.${tk.category}`)}
            {tk.jobType && tk.jobId && <span dir="ltr">{tk.jobType} …{tk.jobId.slice(-6)}</span>}
            <span dir="ltr" title={tk.accountId}>👤 …{tk.accountId.slice(-6)}</span>
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {tk.assignedTo !== selfId && <Button size="sm" variant="outline" disabled={assign.isPending} onClick={() => assign.mutate()}>{t("assignMe")}</Button>}
          {tk.status !== "RESOLVED" && !closed && <Button size="sm" variant="brand" disabled={status.isPending} onClick={() => status.mutate("RESOLVED")}>{t("resolve")}</Button>}
          {!closed && <Button size="sm" variant="ghost" disabled={status.isPending} onClick={() => status.mutate("CLOSED")}>{t("close")}</Button>}
          {(closed || tk.status === "RESOLVED") && <Button size="sm" variant="outline" disabled={status.isPending} onClick={() => status.mutate("OPEN")}>{t("reopen")}</Button>}
        </div>
      </div>
      <p className="text-caption text-muted">{tk.assignedTo ? (tk.assignedTo === selfId ? t("assignedToMe") : t("assignedToOther")) : t("unassigned")}</p>
      <ol className="flex max-h-[28rem] flex-col gap-2 overflow-auto rounded-md bg-surface-muted p-3" aria-label={t("messages")}>
        {tk.messages.map((m) => (
          <li key={m.id} className={m.authorRole === "AGENT" ? "max-w-[80%] self-end rounded-md bg-brand-soft p-2" : "max-w-[80%] self-start rounded-md bg-surface p-2 shadow-e1"}>
            <p className="whitespace-pre-wrap text-body">{m.body}</p>
            <span className="text-caption text-muted">{m.authorRole === "AGENT" ? t("agent") : t("user")} · {fmt.format(new Date(m.createdAt))}</span>
          </li>
        ))}
      </ol>
      {!closed ? (
        <form className="flex flex-col gap-2" onSubmit={submit}>
          <Textarea label={t("reply")} value={reply} maxLength={2000} onChange={(e) => setReply(e.target.value)} />
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={send.isPending || !reply.trim()}>{t("send")}</Button>
            <span className="text-caption text-muted">{t("replyHint")}</span>
            {send.isError && <span role="alert" className="text-caption text-danger">{c("error")}</span>}
          </div>
        </form>
      ) : (
        <p className="text-label text-muted">{t("closedHint")}</p>
      )}
    </Card>
  );
}

export function SupportView({ selfId }: { selfId: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const { api, mock } = useApi();
  const [f, setF] = useState<{ status: TicketStatus | ""; category: TicketCategory | ""; app: TicketApp | ""; mine: boolean }>({ status: "OPEN", category: "", app: "", mine: false });
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string>();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  useEffect(() => {
    const next = search.trim();
    if (next === q) return;
    const id = setTimeout(() => { setQ(next); setCursors([undefined]); }, 300);
    return () => clearTimeout(id);
  }, [search, q]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((s) => ({ ...s, [k]: v })); setCursors([undefined]); };

  const list = useQuery({
    queryKey: ["admin", "tickets", f, q, cursor, mock],
    queryFn: async (): Promise<{ items: Ticket[]; nextCursor: string | null }> =>
      mock
        ? supportMocks.list({ status: f.status || undefined, category: f.category || undefined, app: f.app || undefined, mine: f.mine, q }, selfId)
        : (unwrap(
            await api.GET("/admin/support/tickets", {
              params: { query: { status: f.status || undefined, category: f.category || undefined, app: f.app || undefined, assignedTo: f.mine ? "me" : undefined, q: q || undefined, cursor, limit: 30 } },
            }),
          ) as unknown as { items: Ticket[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
    refetchInterval: POLL_MS,
  });
  const fmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("admin.nav.support")}</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <label className="col-span-2 flex flex-col gap-1.5 text-label font-semibold md:col-span-1">
          {t("admin.support.search")}
          <input type="search" className="min-h-touch rounded-md border border-border bg-surface px-3 text-body font-normal" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <Select label={t("admin.support.statusLabel")} value={f.status} onChange={(e) => set("status", e.target.value as TicketStatus | "")}>
          <option value="">{t("common.all")}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(`admin.support.status.${s}`)}</option>)}
        </Select>
        <Select label={t("admin.support.categoryLabel")} value={f.category} onChange={(e) => set("category", e.target.value as TicketCategory | "")}>
          <option value="">{t("common.all")}</option>
          {CATEGORIES.map((s) => <option key={s} value={s}>{t(`admin.support.category.${s}`)}</option>)}
        </Select>
        <Select label={t("admin.support.appLabel")} value={f.app} onChange={(e) => set("app", e.target.value as TicketApp | "")}>
          <option value="">{t("common.all")}</option>
          {APPS.map((s) => <option key={s} value={s}>{t(`admin.support.app.${s}`)}</option>)}
        </Select>
        <label className="flex min-h-touch items-center gap-2 self-end text-label">
          <input type="checkbox" className="size-5" checked={f.mine} onChange={(e) => set("mine", e.target.checked)} />
          {t("admin.support.mine")}
        </label>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[24rem_1fr]">
        <Card className="flex flex-col gap-2 p-2">
          {list.isPending ? (
            <LoadingState label={t("common.loading")} />
          ) : list.isError ? (
            <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => list.refetch()} error={list.error} />
          ) : list.data.items.length === 0 ? (
            f.status || f.category || f.app || f.mine || q ? (
              <NoResultsState onClear={() => { setF({ status: "", category: "", app: "", mine: false }); setSearch(""); setCursors([undefined]); }} />
            ) : (
              <EmptyState title={t("admin.support.empty")} />
            )
          ) : (
            <ul className="flex flex-col" aria-label={t("admin.support.queue")}>
              {list.data.items.map((tk) => (
                <li key={tk.id}>
                  <button
                    type="button"
                    aria-current={selected === tk.id}
                    onClick={() => setSelected(tk.id)}
                    className="flex w-full flex-col gap-1 rounded-md p-3 text-start hover:bg-surface-muted aria-[current=true]:bg-brand-soft"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold">#{tk.number} · {tk.subject}</span>
                      <Badge tone={tone[tk.status]}>{t(`admin.support.status.${tk.status}`)}</Badge>
                    </span>
                    <span className="text-caption text-muted">{t(`admin.support.app.${tk.app}`)} · {t(`admin.support.category.${tk.category}`)} · {fmt.format(new Date(tk.lastMessageAt))}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <nav className="flex items-center justify-between px-2 text-label text-muted" aria-label="pagination">
            <span>{t("common.page", { page: cursors.length })}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={cursors.length <= 1} onClick={() => setCursors((s) => s.slice(0, -1))}>{t("common.previous")}</Button>
              <Button size="sm" variant="outline" disabled={!list.data?.nextCursor} onClick={() => list.data?.nextCursor && setCursors((s) => [...s, list.data!.nextCursor!])}>{t("common.next")}</Button>
            </div>
          </nav>
        </Card>
        {selected ? <TicketPanel key={selected} id={selected} selfId={selfId} /> : <Card><EmptyState title={t("admin.support.pick")} /></Card>}
      </div>
    </div>
  );
}
