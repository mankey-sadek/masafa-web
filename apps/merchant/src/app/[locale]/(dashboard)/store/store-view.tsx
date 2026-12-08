"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, CardTitle, ErrorState, Input, LoadingState, Select } from "@masafa/ui";
import { formatMoney, parsePounds } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { catalogMocks, uploadImage, type Hours, type MerchantStore, type StorePatch, type StoreStatus } from "@/lib/catalog";

const tone: Record<StoreStatus, NonNullable<BadgeProps["tone"]>> = { DRAFT: "info", ACTIVE: "success", PAUSED: "warning", CLOSED: "danger" };
const DAYS = [6, 0, 1, 2, 3, 4, 5]; // يبدأ الأسبوع من السبت في مصر

function useStore(storeId: string) {
  const { api, mock } = useApi();
  return useQuery({
    queryKey: ["merchant", "store", storeId, mock],
    queryFn: async (): Promise<MerchantStore> =>
      mock ? catalogMocks.store() : (unwrap(await api.GET("/merchant/stores/{storeId}", { params: { path: { storeId } } })) as unknown as MerchantStore),
  });
}

function usePatch(storeId: string) {
  const { api, mock } = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: StorePatch) =>
      mock
        ? catalogMocks.patchStore(body)
        : unwrap(await api.PATCH("/merchant/stores/{storeId}", { params: { path: { storeId } }, body: body as never })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["merchant", "store", storeId] }),
  });
}

function Status({ s }: { s: MerchantStore }) {
  const t = useTranslations("merchant.store");
  const c = useTranslations("common");
  const patch = usePatch(s.id);
  const override = s.isOpenOverride === null ? "auto" : s.isOpenOverride ? "open" : "closed";
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>{t("statusTitle")}</CardTitle>
        <div className="flex items-center gap-2">
          <Badge tone={tone[s.status]}>{t(`status.${s.status}`)}</Badge>
          {s.status === "ACTIVE" && <Badge tone={s.isOpen ? "success" : "neutral"}>{s.isOpen ? t("openNow") : t("closedNow")}</Badge>}
        </div>
      </div>
      {s.status === "DRAFT" && <p className="rounded-md bg-info-bg p-3 text-label">{t("draftHint")}</p>}
      {s.status === "CLOSED" && <p className="rounded-md bg-danger-bg p-3 text-label">{t("closedHint")}</p>}
      {(s.status === "ACTIVE" || s.status === "PAUSED") && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-64">
            <Select
              label={t("override")}
              value={override}
              disabled={patch.isPending}
              onChange={(e) => patch.mutate({ isOpenOverride: e.target.value === "auto" ? null : e.target.value === "open" })}
            >
              <option value="auto">{t("overrideAuto")}</option>
              <option value="open">{t("overrideOpen")}</option>
              <option value="closed">{t("overrideClosed")}</option>
            </Select>
          </div>
          <Button variant={s.status === "ACTIVE" ? "outline" : "brand"} disabled={patch.isPending} onClick={() => patch.mutate({ status: s.status === "ACTIVE" ? "PAUSED" : "ACTIVE" })}>
            {s.status === "ACTIVE" ? t("pause") : t("resume")}
          </Button>
        </div>
      )}
      {patch.isError && <p role="alert" className="text-label text-danger">{patch.error instanceof ApiError && patch.error.code === "STORE_NOT_PUBLISHED" ? t("draftHint") : c("error")}</p>}
    </Card>
  );
}

function Settings({ s }: { s: MerchantStore }) {
  const t = useTranslations("merchant.store");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const patch = usePatch(s.id);
  const [prep, setPrep] = useState(String(s.avgPrepMinutes));
  const [min, setMin] = useState(String(s.minOrderAmount / 100));
  const [eta, setEta] = useState(s.etaPromiseMinutes != null ? String(s.etaPromiseMinutes) : "");
  const [error, setError] = useState<string>();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = Number(prep);
    const m = parsePounds(min);
    if (!(Number.isInteger(p) && p >= 1 && p <= 180)) return setError(t("prepRange"));
    if (m == null || m < 0) return setError(t("invalidAmount"));
    const e2 = eta.trim() ? Number(eta) : null;
    if (e2 != null && !(Number.isInteger(e2) && e2 >= 5 && e2 <= 180)) return setError(t("etaRange"));
    setError(undefined);
    patch.mutate({ avgPrepMinutes: p, minOrderAmount: m, ...(e2 !== (s.etaPromiseMinutes ?? null) ? { etaPromiseMinutes: e2 } : {}) });
  };
  return (
    <Card>
      <form className="flex flex-col gap-3" onSubmit={submit} aria-label={t("settings")}>
        <CardTitle>{t("settings")}</CardTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label={t("avgPrep")} inputMode="numeric" dir="ltr" value={prep} onChange={(e) => setPrep(e.target.value)} />
          <Input label={`${t("minOrder")} (${c("egp")})`} inputMode="decimal" dir="ltr" value={min} onChange={(e) => setMin(e.target.value)} />
          <Input label={t("etaPromise")} inputMode="numeric" dir="ltr" placeholder={t("etaPromiseHint")} value={eta} onChange={(e) => setEta(e.target.value)} />
        </div>
        <p className="text-caption text-muted">{t("currentMin", { amount: formatMoney(s.minOrderAmount, locale) })}</p>
        {error && <p role="alert" className="text-label text-danger">{error}</p>}
        {patch.isSuccess && !error && <p role="status" className="text-label text-success">{c("saved")}</p>}
        <div><Button type="submit" disabled={patch.isPending}>{c("save")}</Button></div>
      </form>
    </Card>
  );
}

function Images({ s }: { s: MerchantStore }) {
  const t = useTranslations("merchant.store");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const patch = usePatch(s.id);
  const [preview, setPreview] = useState<{ logo?: string; cover?: string }>({});
  const [error, setError] = useState<string>();
  const upload = async (kind: "logo" | "cover", file?: File) => {
    if (!file) return;
    setError(undefined);
    try {
      const { key, previewUrl } = await uploadImage(api, s.id, file, mock);
      await patch.mutateAsync(kind === "logo" ? { logoKey: key } : { coverKey: key });
      setPreview((p) => ({ ...p, [kind]: previewUrl }));
    } catch (e) {
      setError(e instanceof Error && e.message === "SIZE" ? t("imageTooBig") : e instanceof Error && e.message === "TYPE" ? t("imageType") : c("error"));
    }
  };
  return (
    <Card className="flex flex-col gap-3">
      <CardTitle>{t("images")}</CardTitle>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {(["logo", "cover"] as const).map((k) => {
          const src = preview[k] ?? (k === "logo" ? s.logoUrl : s.coverUrl);
          return (
            <label key={k} className="flex flex-col gap-2 text-label font-semibold">
              {t(k)}
              {src ? <img src={src} alt="" className={k === "logo" ? "size-24 rounded-md object-cover" : "h-24 w-full rounded-md object-cover"} /> : <span className={k === "logo" ? "size-24 rounded-md bg-surface-muted" : "h-24 w-full rounded-md bg-surface-muted"} aria-hidden />}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="text-label font-normal" onChange={(e) => upload(k, e.target.files?.[0])} />
            </label>
          );
        })}
      </div>
      <p className="text-caption text-muted">{t("imageHint")}</p>
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
    </Card>
  );
}

/** مواعيد العمل: فترة أو أكثر لكل يوم، والفترة بعد منتصف الليل (مثل 10:00 إلى 02:00) مسموحة. */
function HoursEditor({ s }: { s: MerchantStore }) {
  const t = useTranslations("merchant.store");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [rows, setRows] = useState<Hours[]>(s.hours);
  useEffect(() => setRows(s.hours), [s.hours]);
  const [error, setError] = useState<string>();
  const save = useMutation({
    mutationFn: async (hours: Hours[]) =>
      mock ? catalogMocks.setHours(hours) : unwrap(await api.PUT("/merchant/stores/{storeId}/hours", { params: { path: { storeId: s.id } }, body: hours })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["merchant", "store", s.id] }),
    onError: () => setError(c("error")),
  });
  const update = (i: number, patch: Partial<Hours>) => setRows((r) => r.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  const dayName = (d: number) => t(`days.${d}`);
  const ordered = rows.map((h, i) => ({ h, i })).sort((a, b) => DAYS.indexOf(a.h.dayOfWeek) - DAYS.indexOf(b.h.dayOfWeek) || a.h.opensAt.localeCompare(b.h.opensAt));
  const submit = () => {
    if (rows.some((h) => !/^\d{2}:\d{2}$/.test(h.opensAt) || !/^\d{2}:\d{2}$/.test(h.closesAt) || h.opensAt === h.closesAt)) return setError(t("hoursInvalid"));
    setError(undefined);
    save.mutate(rows);
  };
  return (
    <Card className="flex flex-col gap-3">
      <CardTitle>{t("hours")}</CardTitle>
      <p className="text-caption text-muted">{t("hoursHint")}</p>
      <ul className="flex flex-col gap-2" aria-label={t("hours")}>
        {ordered.map(({ h, i }) => (
          <li key={i} className="flex flex-wrap items-end gap-2">
            <div className="w-32">
              <Select label={t("day")} value={h.dayOfWeek} onChange={(e) => update(i, { dayOfWeek: Number(e.target.value) })}>
                {DAYS.map((d) => <option key={d} value={d}>{dayName(d)}</option>)}
              </Select>
            </div>
            <Input type="time" label={t("opens")} value={h.opensAt} onChange={(e) => update(i, { opensAt: e.target.value })} className="w-32" />
            <Input type="time" label={t("closes")} value={h.closesAt} onChange={(e) => update(i, { closesAt: e.target.value })} className="w-32" />
            <Button size="sm" variant="ghost" aria-label={`${t("removePeriod")} ${dayName(h.dayOfWeek)}`} onClick={() => setRows((r) => r.filter((_, j) => j !== i))}>{t("removePeriod")}</Button>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="text-label text-muted">{t("noHours")}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => setRows((r) => [...r, { dayOfWeek: 6, opensAt: "10:00", closesAt: "23:00" }])}>{t("addPeriod")}</Button>
        <Button disabled={save.isPending} onClick={submit}>{c("save")}</Button>
        {error && <span role="alert" className="text-label text-danger">{error}</span>}
        {save.isSuccess && !error && <span role="status" className="text-label text-success">{c("saved")}</span>}
      </div>
    </Card>
  );
}

export function StoreView({ storeId }: { storeId: string }) {
  const c = useTranslations("common");
  const locale = useLocale();
  const q = useStore(storeId);
  if (q.isPending) return <LoadingState label={c("loading")} />;
  if (q.isError) return <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => q.refetch()} error={q.error} />;
  const s = q.data;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col">
        <span className="text-h2 font-bold">{locale === "ar" ? s.nameAr : s.nameEn}</span>
        {s.addressText && <span className="text-label text-muted">{s.addressText}</span>}
      </div>
      <Status s={s} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Settings key={`${s.avgPrepMinutes}-${s.minOrderAmount}`} s={s} />
        <Images s={s} />
      </div>
      <HoursEditor s={s} />
    </div>
  );
}
