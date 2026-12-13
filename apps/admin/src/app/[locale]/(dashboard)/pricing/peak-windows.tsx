"use client";

import { fmtDate } from "@masafa/utils";
import { unwrap, type PeakWindow, type PeakWindowPatch } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, ErrorState, Input, LoadingState, Switch } from "@masafa/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { peakMocks } from "./mock-peaks";

const DAYS = [6, 0, 1, 2, 3, 4, 5] as const; // السبت أولًا كما في مصر
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** أوقات الذروة للمشاوير (التصميم 18): مفتاح لكل نافذة ومضاعفها. السعر = الأعلى بين مضاعف القاعدة والنافذة. */
export function PeakWindows() {
  const t = useTranslations("admin.pricing.peak");
  const tc = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const list = useQuery({
    queryKey: ["admin", "peak-windows", mock],
    queryFn: async (): Promise<PeakWindow[]> => (mock ? peakMocks.list() : (unwrap(await api.GET("/admin/peak-windows")) as unknown as PeakWindow[])),
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "peak-windows"] });
  const toggle = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) =>
      mock ? peakMocks.patch(id, { enabled }) : unwrap(await api.PUT("/admin/peak-windows/{peakId}", { params: { path: { peakId: id } }, body: { enabled } as never })),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => (mock ? peakMocks.remove(id) : unwrap(await api.DELETE("/admin/peak-windows/{peakId}", { params: { path: { peakId: id } } }))),
    onSuccess: refresh,
  });
  const dayNames = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { weekday: "long" });
  // 2026-12-06 يوم أحد
  const dayName = (d: number) => fmtDate(dayNames, Date.UTC(2026, 11, 6 + d, 12));
  const daysLabel = (days: number[] = []) => {
    const s = [...days].sort().join(",");
    if (s === "0,1,2,3,4,5,6") return t("everyDay");
    if (s === "0,1,2,3,4,6") return t("weekdays");
    return DAYS.filter((d) => days.includes(d)).map(dayName).join("، ");
  };

  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("title")}>
      <div className="flex items-center justify-between gap-2">
        <CardTitle>{t("title")}</CardTitle>
        {!adding && <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>{t("add")}</Button>}
      </div>
      <p className="text-caption text-muted">{t("hint")}</p>
      {list.isPending ? (
        <LoadingState rows={3} columns={3} />
      ) : list.isError ? (
        <ErrorState onRetry={() => list.refetch()} error={list.error} />
      ) : list.data.length === 0 && !adding ? (
        <p className="py-4 text-center text-label text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col">
          {list.data.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-2.5 last:border-0">
              <div className="flex min-w-0 flex-col">
                <span className="font-semibold">{(locale === "ar" ? w.nameAr : w.nameEn) || daysLabel(w.days)}</span>
                <span className="text-caption text-muted">
                  {daysLabel(w.days)} · <span dir="ltr">{w.startTime}–{w.endTime}</span>
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold tabular-nums" dir="ltr">×{((w.multiplierBps ?? 10000) / 10000).toFixed(1)}</span>
                <Switch checked={!!w.enabled} disabled={toggle.isPending} label={`${t("enabled")} ${(locale === "ar" ? w.nameAr : w.nameEn) ?? ""}`} onChange={(v) => toggle.mutate({ id: w.id, enabled: v })} />
                <Button size="sm" variant="ghost" aria-label={`${tc("delete")} ${w.nameAr ?? ""}`} disabled={remove.isPending} onClick={() => remove.mutate(w.id)}>✕</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {adding && <AddWindow dayName={dayName} onDone={() => { setAdding(false); void refresh(); }} />}
    </Card>
  );
}

function AddWindow({ dayName, onDone }: { dayName: (d: number) => string; onDone: () => void }) {
  const t = useTranslations("admin.pricing.peak");
  const tc = useTranslations("common");
  const { api, mock } = useApi();
  const [v, setV] = useState({ nameAr: "", nameEn: "", start: "08:00", end: "10:00", mult: "1.3" });
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [error, setError] = useState<string>();
  const save = useMutation({
    mutationFn: async (body: PeakWindowPatch) => (mock ? peakMocks.add(body) : unwrap(await api.POST("/admin/peak-windows", { body: body as never }))),
    onSuccess: onDone,
    onError: () => setError(tc("error")),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const m = Number(v.mult);
    if (!v.nameAr.trim() || !v.nameEn.trim()) return setError(t("nameRequired"));
    if (!TIME.test(v.start) || !TIME.test(v.end) || v.start === v.end) return setError(t("timeInvalid"));
    if (!(m >= 1 && m <= 3)) return setError(t("multInvalid"));
    if (!days.length) return setError(t("daysRequired"));
    setError(undefined);
    save.mutate({ nameAr: v.nameAr.trim(), nameEn: v.nameEn.trim(), days, startTime: v.start, endTime: v.end, multiplierBps: Math.round(m * 10000), enabled: true, zoneId: null });
  };
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-[16px] bg-black/[0.03] p-3" noValidate>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input label={t("nameAr")} value={v.nameAr} onChange={set("nameAr")} />
        <Input label={t("nameEn")} dir="ltr" value={v.nameEn} onChange={set("nameEn")} />
        <Input label={t("start")} type="time" dir="ltr" value={v.start} onChange={set("start")} />
        <Input label={t("end")} type="time" dir="ltr" value={v.end} onChange={set("end")} />
        <Input label={t("multiplier")} inputMode="decimal" dir="ltr" value={v.mult} onChange={set("mult")} />
      </div>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1.5 text-label font-semibold">{t("days")}</legend>
        {DAYS.map((d) => (
          <label key={d} className="flex items-center gap-1.5 text-label">
            <input type="checkbox" checked={days.includes(d)} onChange={(e) => setDays((s) => (e.target.checked ? [...s, d] : s.filter((x) => x !== d)))} />
            {dayName(d)}
          </label>
        ))}
      </fieldset>
      <p className="text-caption text-muted">{t("midnightHint")}</p>
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={save.isPending}>{tc("save")}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>{tc("cancel")}</Button>
      </div>
    </form>
  );
}
