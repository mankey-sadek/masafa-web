"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, CardTitle, ErrorState, Input, LoadingState, PageHeader, Select, Switch } from "@masafa/ui";
import { Upload } from "lucide-react";
import { parsePounds } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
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
    <Card className="flex flex-col gap-3 !py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold">{t("statusTitle")}</span>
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

/** الهوية: الغلاف والشعار (يرفعهم التاجر)، والاسم والهاتف للعرض لأن الإدارة هي اللي بتعدّلهم. */
function Identity({ s }: { s: MerchantStore }) {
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
  const logo = preview.logo ?? s.logoUrl;
  const cover = preview.cover ?? s.coverUrl;
  const file = (k: "logo" | "cover") => <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={t(k === "logo" ? "changeLogo" : "changeCover")} onChange={(e) => upload(k, e.target.files?.[0])} />;
  return (
    <Card className="flex flex-col gap-4" role="region" aria-label={t("identity")}>
      <CardTitle>{t("identity")}</CardTitle>
      <label className="group relative block h-36 cursor-pointer overflow-hidden rounded-[14px] bg-[var(--ms-mint-100,#D1FAE5)]">
        {cover ? <img src={cover} alt="" className="size-full object-cover" /> : <span className="grid size-full place-items-center text-caption text-[var(--ms-mint-700)]">{t("cover")}</span>}
        <span className="absolute bottom-2 end-2 rounded-full bg-white/90 px-3 py-1 text-caption font-semibold opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">{t("changeCover")}</span>
        {file("cover")}
      </label>
      <div className="flex items-center gap-3">
        {logo ? <img src={logo} alt="" className="size-[72px] rounded-[14px] object-cover" /> : <span className="grid size-[72px] place-items-center rounded-[14px] bg-[var(--ms-mint-100,#D1FAE5)] text-caption text-[var(--ms-mint-700)]">{t("logo")}</span>}
        <label className="ms-glass inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[14px] font-semibold">
          <Upload className="size-[18px]" aria-hidden />{t("changeLogo")}{file("logo")}
        </label>
      </div>
      <Input label={t("nameAr")} value={s.nameAr} readOnly />
      <Input label={t("nameEn")} value={s.nameEn} dir="ltr" readOnly />
      <Input label={t("phone")} value={s.phone ?? ""} placeholder="01xxxxxxxxx" dir="ltr" readOnly />
      <p className="text-caption text-muted">{t("identityHint")} {t("imageHint")}</p>
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
    </Card>
  );
}

type Draft = { hours: Hours[]; prep: string; min: string; eta: string };
const toDraft = (s: MerchantStore): Draft => ({ hours: s.hours, prep: String(s.avgPrepMinutes), min: String(s.minOrderAmount / 100), eta: s.etaPromiseMinutes != null ? String(s.etaPromiseMinutes) : "" });

/** مواعيد العمل: مفتاح لكل يوم، وفترة أو أكثر لما يكون مفتوح (الفترة بعد منتصف الليل مسموحة). */
function HoursCard({ hours, onChange }: { hours: Hours[]; onChange: (h: Hours[]) => void }) {
  const t = useTranslations("merchant.store");
  const dayName = (d: number) => t(`days.${d}`);
  const set = (i: number, p: Partial<Hours>) => onChange(hours.map((h, j) => (j === i ? { ...h, ...p } : h)));
  return (
    <ul className="flex flex-col" aria-label={t("hours")}>
      {DAYS.map((d) => {
        const rows = hours.map((h, i) => ({ h, i })).filter((x) => x.h.dayOfWeek === d).sort((a, b) => a.h.opensAt.localeCompare(b.h.opensAt));
        const open = rows.length > 0;
        return (
          <li key={d} className="flex flex-wrap items-center gap-3 border-b border-black/5 py-2.5 last:border-0">
            <span className="w-20 text-[14px] font-semibold">{dayName(d)}</span>
            <Switch
              label={dayName(d)}
              checked={open}
              onChange={(on) => onChange(on ? [...hours, { dayOfWeek: d, opensAt: "10:00", closesAt: "23:00" }] : hours.filter((h) => h.dayOfWeek !== d))}
            />
            {open ? (
              <div className="flex flex-col gap-1.5">
                {rows.map(({ h, i }, k) => (
                  <div key={i} className="flex items-center gap-1.5 text-[13px]">
                    <input type="time" dir="ltr" aria-label={`${t("opens")} ${dayName(d)}`} value={h.opensAt} onChange={(e) => set(i, { opensAt: e.target.value })} className="ms-glass-flat h-8 rounded-full px-2.5 tabular-nums" />
                    <span aria-hidden>–</span>
                    <input type="time" dir="ltr" aria-label={`${t("closes")} ${dayName(d)}`} value={h.closesAt} onChange={(e) => set(i, { closesAt: e.target.value })} className="ms-glass-flat h-8 rounded-full px-2.5 tabular-nums" />
                    {k > 0 ? (
                      <Button size="sm" variant="link" aria-label={`${t("removePeriod")} ${dayName(d)}`} onClick={() => onChange(hours.filter((_, j) => j !== i))}>{t("removePeriod")}</Button>
                    ) : (
                      <Button size="sm" variant="link" aria-label={`${t("addPeriod")} ${dayName(d)}`} onClick={() => onChange([...hours, { dayOfWeek: d, opensAt: "18:00", closesAt: "23:00" }])}>+</Button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-[13px] text-muted">{t("closedDay")}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** بيانات المتجر (التصميم M03): الهوية، ومواعيد العمل والتوصيل، وزر «حفظ التغييرات» واحد. */
export function StoreView({ storeId }: { storeId: string }) {
  const t = useTranslations("merchant.store");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const q = useStore(storeId);
  const patch = usePatch(storeId);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Partial<Record<"prep" | "min" | "eta" | "hours", string>>>({});
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (q.data) setDraft(toDraft(q.data)); }, [q.data]);
  const putHours = useMutation({
    mutationFn: async (hours: Hours[]) =>
      mock ? catalogMocks.setHours(hours) : unwrap(await api.PUT("/merchant/stores/{storeId}/hours", { params: { path: { storeId } }, body: hours })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["merchant", "store", storeId] }),
  });
  if (q.isPending || !draft) return <LoadingState label={c("loading")} />;
  if (q.isError) return <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => q.refetch()} error={q.error} />;
  const s = q.data;
  const base = toDraft(s);
  const hoursDirty = JSON.stringify(draft.hours) !== JSON.stringify(base.hours);
  const dirty = hoursDirty || draft.prep !== base.prep || draft.min !== base.min || draft.eta !== base.eta;
  const set = (p: Partial<Draft>) => { setSaved(false); setDraft((d) => (d ? { ...d, ...p } : d)); };

  const save = async () => {
    const e: typeof errors = {};
    const p = Number(draft.prep);
    const m = parsePounds(draft.min);
    const eta = draft.eta.trim() ? Number(draft.eta) : null;
    if (!(Number.isInteger(p) && p >= 1 && p <= 180)) e.prep = t("prepRange");
    if (m == null || m < 0) e.min = t("invalidAmount");
    if (eta != null && !(Number.isInteger(eta) && eta >= 5 && eta <= 180)) e.eta = t("etaRange");
    if (draft.hours.some((h) => !/^\d{2}:\d{2}$/.test(h.opensAt) || !/^\d{2}:\d{2}$/.test(h.closesAt) || h.opensAt === h.closesAt)) e.hours = t("hoursInvalid");
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      const body: StorePatch = {};
      if (p !== s.avgPrepMinutes) body.avgPrepMinutes = p;
      if (m !== s.minOrderAmount) body.minOrderAmount = m!;
      if (eta !== (s.etaPromiseMinutes ?? null)) body.etaPromiseMinutes = eta;
      if (Object.keys(body).length) await patch.mutateAsync(body);
      if (hoursDirty) await putHours.mutateAsync(draft.hours);
      setSaved(true);
    } catch {
      setErrors({ hours: c("error") });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("title")}
        subtitle={[s.nameAr, s.addressText].filter(Boolean).join(" · ")}
        actions={
          <>
            {saved && !dirty && <span role="status" className="text-label text-success">{c("saved")}</span>}
            <Button onClick={save} disabled={!dirty || patch.isPending || putHours.isPending}>{t("saveAll")}</Button>
          </>
        }
      />
      <Status s={s} />
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <Identity s={s} />
        <Card className="flex flex-col gap-3">
          <section role="region" aria-label={t("hours")} className="flex flex-col gap-1">
            <CardTitle>{t("hours")}</CardTitle>
            <HoursCard hours={draft.hours} onChange={(hours) => set({ hours })} />
            {errors.hours && <p role="alert" className="text-label text-danger">{errors.hours}</p>}
          </section>
          <section role="region" aria-label={t("delivery")} className="flex flex-col gap-3 pt-2">
            <CardTitle>{t("delivery")}</CardTitle>
            <Input label={`${t("minOrder")} (${c("egp")})`} inputMode="decimal" dir="ltr" value={draft.min} error={errors.min} onChange={(e) => set({ min: e.target.value })} />
            <Input label={t("avgPrep")} inputMode="numeric" dir="ltr" value={draft.prep} error={errors.prep} onChange={(e) => set({ prep: e.target.value })} />
            <Input label={t("etaPromise")} inputMode="numeric" dir="ltr" placeholder={t("etaPromiseHint")} value={draft.eta} error={errors.eta} onChange={(e) => set({ eta: e.target.value })} />
          </section>
        </Card>
      </div>
    </div>
  );
}
