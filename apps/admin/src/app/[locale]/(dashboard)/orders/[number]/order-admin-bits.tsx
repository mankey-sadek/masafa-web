"use client";

import { fmtDate } from "@masafa/utils";
import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, Input, useToast } from "@masafa/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpDown, XCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { mockAddOrderNote, mockCancelOrder, mockOrderNotes, mockReassign, type OrderNote } from "../mock-orders";

/** التصميم A19: ملاحظات داخلية على الطلب (الإدارة والدعم بس يشوفوها). */
export function OrderNotes({ orderId }: { orderId: string }) {
  const o = useTranslations("admin.order");
  const locale = useLocale();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const key = ["admin", "order-notes", orderId, mock];
  const notes = useQuery({
    queryKey: key,
    queryFn: async (): Promise<{ items: OrderNote[] }> =>
      mock ? mockOrderNotes(orderId) : (unwrap(await api.GET("/admin/orders/{orderId}/notes", { params: { path: { orderId } } })) as unknown as { items: OrderNote[] }),
  });
  const add = useMutation({
    mutationFn: async (v: string) =>
      mock ? mockAddOrderNote(orderId, v) : unwrap(await api.POST("/admin/orders/{orderId}/notes", { params: { path: { orderId } }, body: { text: v } })),
    onSuccess: () => {
      setText("");
      void qc.invalidateQueries({ queryKey: key });
    },
  });
  const time = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "short", timeStyle: "short" });
  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={o("notes")}>
      <CardTitle>{o("notes")}</CardTitle>
      {notes.data?.items.length ? (
        <ul className="flex max-h-60 flex-col gap-2 overflow-y-auto">
          {notes.data.items.map((n) => (
            <li key={n.id} className="rounded-md bg-black/[.04] px-3 py-2 text-label">
              <span className="text-muted tabular-nums">{fmtDate(time, n.createdAt)}: </span>{n.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-label text-muted">{notes.isPending ? "…" : o("noNotes")}</p>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) add.mutate(text.trim());
        }}
      >
        <div className="flex-1"><Input label={o("addNote")} className="w-full" value={text} maxLength={1000} placeholder={o("addNotePh")} onChange={(e) => setText(e.target.value)} error={add.isError ? o("noteFailed") : undefined} /></div>
        <Button type="submit" variant="outline" disabled={!text.trim() || add.isPending}>{o("saveNote")}</Button>
      </form>
    </Card>
  );
}

/** إعادة تعيين مندوب: للطلب ASSIGNED قبل الاستلام بس. يرجع الطلب للبحث من غير المندوب الحالي. */
export function ReassignAction({ orderId, status, onDone }: { orderId: string; status: string; onDone: () => void }) {
  const o = useTranslations("admin.order");
  const { api, mock } = useApi();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const allowed = status === "ASSIGNED";
  const go = useMutation({
    mutationFn: async () =>
      mock ? mockReassign(orderId) : unwrap(await api.POST("/admin/orders/{orderId}/reassign", { params: { path: { orderId } }, body: reason.trim() ? { reason: reason.trim() } : {} })),
    onSuccess: () => {
      setOpen(false);
      setReason("");
      toast({ message: o("reassigned") });
      onDone();
    },
  });
  return (
    <div className="relative">
      <Button variant="outline" disabled={!allowed} title={allowed ? undefined : o("reassignOnlyAssigned")} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <ArrowUpDown className="size-[18px]" aria-hidden />{o("reassign")}
      </Button>
      {open && (
        <div role="dialog" aria-label={o("reassign")} className="ms-glass absolute end-0 top-12 z-20 flex w-80 flex-col gap-3 rounded-card p-4 shadow-lg">
          <p className="text-label text-muted">{o("reassignHint")}</p>
          <Input label={o("reason")} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
          {go.isError && <p className="text-caption text-danger">{go.error instanceof ApiError && go.error.code === "INVALID_ORDER_STATE" ? o("reassignOnlyAssigned") : o("reassignFailed")}</p>}
          <div className="flex gap-2">
            <Button onClick={() => go.mutate()} disabled={go.isPending}>{o("reassignConfirm")}</Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>{o("cancel")}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

const CANCELLABLE = ["AWAITING_PAYMENT", "PENDING", "ACCEPTED", "ITEM_UNAVAILABLE", "READY", "ASSIGNED"];

/** إلغاء الطلب من الأدمن (POST /v1/orders/{id}/cancel): قبل الاستلام بس، بسبب إجباري وتأكيد. */
export function CancelOrderAction({ orderId, status, onDone }: { orderId: string; status: string; onDone: () => void }) {
  const o = useTranslations("admin.order");
  const { api, mock } = useApi();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const allowed = CANCELLABLE.includes(status);
  const go = useMutation({
    mutationFn: async () =>
      mock ? mockCancelOrder(orderId) : unwrap(await api.POST("/orders/{orderId}/cancel", { params: { path: { orderId } }, body: { reason: reason.trim() } })),
    onSuccess: () => {
      setOpen(false);
      setReason("");
      toast({ message: o("cancelled") });
      onDone();
    },
  });
  return (
    <div className="relative">
      <Button variant="outline" disabled={!allowed} title={allowed ? undefined : o("cancelNotAllowed")} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <XCircle className="size-[18px]" aria-hidden />{o("cancelOrder")}
      </Button>
      {open && (
        <form
          role="dialog"
          aria-label={o("cancelOrder")}
          onSubmit={(e) => { e.preventDefault(); if (reason.trim() && !go.isPending) go.mutate(); }}
          className="ms-glass absolute end-0 top-12 z-20 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-card p-4 shadow-lg"
        >
          <p className="text-label text-muted">{o("cancelHint")}</p>
          <Input label={o("cancelReason")} value={reason} maxLength={300} required onChange={(e) => setReason(e.target.value)} />
          {go.isError && <p role="alert" className="text-caption text-danger">{go.error instanceof ApiError && go.error.code === "ORDER_CANCEL_NOT_ALLOWED" ? o("cancelNotAllowed") : o("cancelFailed")}</p>}
          <div className="flex gap-2">
            <Button type="submit" variant="danger" disabled={go.isPending || !reason.trim()}>{o("cancelConfirm")}</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{o("cancel")}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
