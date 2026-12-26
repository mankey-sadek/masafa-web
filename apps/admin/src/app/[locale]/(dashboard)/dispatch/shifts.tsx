"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, DataTable, Input, LoadingState, useToast } from "@masafa/ui";
import { CAIRO_TZ, addDays, cairoIso, cairoToday, fmtDate, formatNumber } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useTableLabels } from "@/lib/labels";
import { dispatchMocks, type NewShift, type Shift, type ShiftBooking } from "./mock-dispatch";

/** مناوبات مناديب الدليفري: الإدارة تفتحها بعدد أماكن، والمندوب يحجز من التطبيق. كل المواعيد بتوقيت القاهرة. */
export function Shifts({ canEdit }: { canEdit: boolean }) {
  const t = useTranslations("admin.dispatch");
  const c = useTranslations("common");
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState<Shift | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const key = ["admin", "shifts", mock];
  const q = useQuery({
    queryKey: key,
    queryFn: async (): Promise<{ items: Shift[] }> => (mock ? dispatchMocks.shifts() : (unwrap(await api.GET("/admin/shifts", { params: { query: { days: 31 } } })) as unknown as { items: Shift[] })),
  });
  const cancel = useMutation({
    mutationFn: async (id: string) => (mock ? dispatchMocks.cancelShift(id) : unwrap(await api.DELETE("/admin/shifts/{id}", { params: { path: { id } } }))),
    onSuccess: () => { setCancelling(null); setOpen(null); toast({ message: t("shiftCancelled") }); },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  const tag = locale === "ar" ? "ar-EG" : "en-EG";
  const day = new Intl.DateTimeFormat(tag, { timeZone: CAIRO_TZ, weekday: "long", day: "numeric", month: "long" });
  const time = new Intl.DateTimeFormat(tag, { timeZone: CAIRO_TZ, timeStyle: "short" });
  const columns: ColumnDef<Shift>[] = [
    { id: "day", header: t("day"), cell: ({ row }) => <span className="font-semibold">{fmtDate(day, row.original.startsAt)}</span> },
    { id: "time", header: t("time"), cell: ({ row }) => `${fmtDate(time, row.original.startsAt)} – ${fmtDate(time, row.original.endsAt)}` },
    { id: "booked", header: t("booked"), cell: ({ row }) => t("bookedOf", { n: formatNumber(row.original.booked, locale), total: formatNumber(row.original.capacity, locale) }) },
    {
      id: "actions", header: "",
      cell: ({ row }) => (
        <span className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setOpen(row.original)}>{t("whoBooked")}</Button>
          {canEdit && (cancelling === row.original.id
            ? <Button size="sm" variant="danger" disabled={cancel.isPending} onClick={() => cancel.mutate(row.original.id)}>{t("confirmCancel")}</Button>
            : <Button size="sm" variant="ghost" onClick={() => setCancelling(row.original.id)}>{t("cancelShift")}</Button>)}
        </span>
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-5">
      {canEdit && <NewShiftForm onDone={() => qc.invalidateQueries({ queryKey: key })} />}
      {cancel.isError && <p role="alert" className="text-label text-danger">{c("error")}</p>}
      <DataTable columns={columns} data={q.data?.items ?? []} getRowId={(r) => r.id} isLoading={q.isPending} error={q.isError && q.error} onRetry={() => q.refetch()} labels={{ ...labels, empty: t("noShifts") }} />
      {open && <Bookings shift={open} title={`${fmtDate(day, open.startsAt)} · ${fmtDate(time, open.startsAt)}`} onClose={() => setOpen(null)} />}
    </div>
  );
}

function NewShiftForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations("admin.dispatch");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const toast = useToast();
  const [f, setF] = useState(() => ({ day: addDays(cairoToday(), 1), from: "17:00", to: "22:00", capacity: "75", days: "1" }));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const create = useMutation({
    mutationFn: async () => {
      // نهاية قبل البداية = بعد نص الليل
      const body: NewShift = { startsAt: cairoIso(f.day, f.from), endsAt: cairoIso(f.to > f.from ? f.day : addDays(f.day, 1), f.to), capacity: Number(f.capacity), days: Number(f.days) };
      return mock ? dispatchMocks.createShift(body) : unwrap(await api.POST("/admin/shifts", { body }));
    },
    onSuccess: () => { toast({ message: t("shiftAdded") }); onDone(); },
  });
  return (
    <Card>
      <form aria-label={t("newShift")} className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <CardTitle>{t("newShift")}</CardTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Input label={t("day")} type="date" required min={cairoToday()} value={f.day} onChange={set("day")} />
          <Input label={t("from")} type="time" required value={f.from} onChange={set("from")} />
          <Input label={t("to")} type="time" required value={f.to} onChange={set("to")} />
          <Input label={t("capacity")} type="number" required min={1} max={1000} value={f.capacity} onChange={set("capacity")} />
          <Input label={t("repeatDays")} type="number" required min={1} max={30} value={f.days} onChange={set("days")} />
        </div>
        {create.isError && <p role="alert" className="text-label text-danger">{create.error instanceof ApiError && create.error.code === "INVALID_SHIFT" ? t("invalidShift") : c("error")}</p>}
        <Button type="submit" className="self-start" disabled={create.isPending}>{t("addShift")}</Button>
      </form>
    </Card>
  );
}

function Bookings({ shift, title, onClose }: { shift: Shift; title: string; onClose: () => void }) {
  const t = useTranslations("admin.dispatch");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "shift-bookings", shift.id, mock],
    queryFn: async (): Promise<{ items: ShiftBooking[] }> => (mock ? dispatchMocks.bookings() : (unwrap(await api.GET("/admin/shifts/{id}/bookings", { params: { path: { id: shift.id } } })) as unknown as { items: ShiftBooking[] })),
  });
  return (
    <Card role="region" aria-label={t("whoBooked")} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <CardTitle>{title}</CardTitle>
        <Button size="sm" variant="ghost" onClick={onClose}>{c("close")}</Button>
      </div>
      {q.isPending ? <LoadingState rows={2} columns={2} /> : q.isError ? <p role="alert" className="text-label text-danger">{c("error")}</p> : !q.data.items.length ? (
        <p className="text-label text-muted">{t("noBookings")}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-x-6 md:grid-cols-2">
          {q.data.items.map((b) => (
            <li key={b.driverId} className="flex justify-between gap-3 border-b border-border py-2">
              <span>{b.name ?? "—"}</span>
              <span dir="ltr" className="text-muted">{b.phone}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
