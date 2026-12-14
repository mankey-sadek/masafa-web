"use client";

import { fmtDate } from "@masafa/utils";
import { ApiError, unwrap, type Banner, type BannerInput, type BannerPlacement } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, CardTitle, EmptyState, ErrorState, Input, LoadingState, PageHeader, Segmented, Select, StatCard, useToast } from "@masafa/ui";
import { Plus } from "lucide-react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { promoMocks } from "@/lib/promo-mocks";
import { BannerPreview } from "./banner-preview";

const PLACEMENTS: BannerPlacement[] = ["HOME_TOP", "GROCERY_TOP", "RESTAURANTS_TOP"];
const STYLES = ["MINT", "LIME", "DARK", "IMAGE"] as const;
const stateTone: Record<string, NonNullable<BadgeProps["tone"]>> = { LIVE: "success", SCHEDULED: "info", DRAFT: "neutral", ENDED: "neutral" };
const toLocalInput = (iso?: string) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");
const fromLocalInput = (v: string) => new Date(v).toISOString();

type Draft = BannerInput & { imageUrl?: string | null };
const empty = (placement: BannerPlacement): Draft => ({
  placement, titleAr: "", titleEn: "", kickerAr: "", subtitleAr: "", ctaTextAr: "", ctaTextEn: "", deepLink: "", style: "MINT", audience: "ALL",
  startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(), status: "DRAFT",
});

function Editor({ initial, id, onDone }: { initial: Draft; id: string | null; onDone: () => void }) {
  const t = useTranslations("admin.banners");
  const c = useTranslations("common");
  const locale = useLocale();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const [v, setV] = useState<Draft>(initial);
  const [error, setError] = useState<string>();
  const set = <K extends keyof Draft>(k: K, val: Draft[K]) => setV((s) => ({ ...s, [k]: val }));
  const save = useMutation({
    mutationFn: async (status: "DRAFT" | "ACTIVE") => {
      const { imageUrl: _i, ...rest } = v;
      const body: BannerInput = { ...rest, status, deepLink: rest.deepLink || null, sponsorStoreId: rest.sponsorStoreId || null };
      if (mock) return promoMocks.saveBanner(id, body);
      return (id
        ? unwrap(await api.PATCH("/admin/banners/{bannerId}", { params: { path: { bannerId: id } }, body }))
        : unwrap(await api.POST("/admin/banners", { body }))) as unknown as Banner;
    },
    onSuccess: (_, status) => {
      void qc.invalidateQueries({ queryKey: ["admin", "banners"] });
      toast({ message: status === "ACTIVE" ? t("published") : t("savedDraft") });
      onDone();
    },
    onError: (e) => setError((e as ApiError).code === "PLACEMENT_FULL" ? t("placementFull") : c("error")),
  });
  const upload = async (file: File) => {
    if (mock) return set("imageUrl", URL.createObjectURL(file));
    try {
      const r = unwrap(await api.POST("/admin/banners/image-url", { body: { contentType: file.type as "image/png" } })) as unknown as { uploadUrl: string; key: string };
      const put = await fetch(r.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!put.ok) throw new Error("upload");
      setV((s) => ({ ...s, imageKey: r.key, imageUrl: URL.createObjectURL(file) }));
    } catch {
      setError(c("error"));
    }
  };
  const submit = (status: "DRAFT" | "ACTIVE") => (e?: FormEvent) => {
    e?.preventDefault();
    if (!v.titleAr.trim() || !v.titleEn.trim()) return setError(t("titlesRequired"));
    if (new Date(v.endsAt) <= new Date(v.startsAt)) return setError(t("datesInvalid"));
    if (v.style === "IMAGE" && !v.imageKey && !mock) return setError(t("imageRequired"));
    setError(undefined);
    save.mutate(status);
  };
  const text = (k: keyof Draft, label: string, ltr?: boolean) => (
    <Input label={label} dir={ltr ? "ltr" : undefined} value={(v[k] as string) ?? ""} onChange={(e) => set(k, e.target.value as never)} />
  );

  return (
    <Card className="ms-screen-enter flex flex-col gap-4" role="region" aria-label={id ? t("edit") : t("new")}>
      <CardTitle>{id ? t("edit") : t("new")}</CardTitle>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="text-label font-semibold text-muted">{t("preview")}</span>
          <BannerPreview b={v} imageUrl={v.imageUrl} locale={locale} adLabel={t("ad")} />
          <span className="text-caption text-muted">{t("previewHint")}</span>
        </div>
        <form className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1" onSubmit={submit("ACTIVE")}>
          {text("titleAr", t("titleAr"))}
          {text("titleEn", t("titleEn"), true)}
          {text("kickerAr", t("kicker"))}
          {text("subtitleAr", t("subtitle"))}
          {text("ctaTextAr", t("ctaAr"))}
          {text("ctaTextEn", t("ctaEn"), true)}
          <div className="sm:col-span-2 xl:col-span-1">{text("deepLink", t("deepLink"), true)}</div>
          <Select label={t("placement")} value={v.placement} onChange={(e) => set("placement", e.target.value as BannerPlacement)}>
            {PLACEMENTS.map((p) => <option key={p} value={p}>{t(`placements.${p}`)}</option>)}
          </Select>
          <Select label={t("audience")} value={v.audience ?? "ALL"} onChange={(e) => set("audience", e.target.value as "ALL")}>
            <option value="ALL">{t("audiences.ALL")}</option>
            <option value="NEW_USERS">{t("audiences.NEW_USERS")}</option>
          </Select>
          <div className="flex flex-col gap-1.5 sm:col-span-2 xl:col-span-1">
            <span className="text-label font-semibold">{t("style")}</span>
            <Segmented label={t("style")} value={v.style ?? "MINT"} onChange={(s) => set("style", s)} options={STYLES.map((s) => ({ value: s, label: t(`styles.${s}`) }))} />
          </div>
          {v.style === "IMAGE" && (
            <label className="flex flex-col gap-1.5 text-label font-semibold sm:col-span-2 xl:col-span-1">
              {t("image")}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
          )}
          <Input type="datetime-local" label={t("startsAt")} value={toLocalInput(v.startsAt)} onChange={(e) => e.target.value && set("startsAt", fromLocalInput(e.target.value))} />
          <Input type="datetime-local" label={t("endsAt")} value={toLocalInput(v.endsAt)} onChange={(e) => e.target.value && set("endsAt", fromLocalInput(e.target.value))} />
          {error && <p role="alert" className="text-label text-danger sm:col-span-2 xl:col-span-1">{error}</p>}
          <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-1">
            <Button type="submit" variant="primary" disabled={save.isPending}>{t("publish")}</Button>
            <Button variant="outline" disabled={save.isPending} onClick={() => submit("DRAFT")()}>{t("saveDraft")}</Button>
            <Button variant="ghost" onClick={onDone}>{c("cancel")}</Button>
          </div>
        </form>
      </div>
    </Card>
  );
}

export function BannersView() {
  const t = useTranslations("admin.banners");
  const tn = useTranslations();
  const locale = useLocale();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [placement, setPlacement] = useState<BannerPlacement | "ALL">("HOME_TOP");
  const newDraft = () => empty(placement === "ALL" ? "HOME_TOP" : placement);
  // التصميم 17: محرر «بنر جديد» ظاهر دائمًا بجوار الجدول.
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft; n: number }>(() => ({ id: null, draft: empty("HOME_TOP"), n: 0 }));
  const startNew = () => setEditing((e) => ({ id: null, draft: newDraft(), n: e.n + 1 }));
  const [dragId, setDragId] = useState<string | null>(null);
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { maximumFractionDigits: 1 });
  const df = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { day: "numeric", month: "short" });

  const stats = useQuery({
    queryKey: ["admin", "banners", "stats", mock],
    queryFn: async () => (mock ? promoMocks.bannerStats() : (unwrap(await api.GET("/admin/banners/stats")) as { activeBanners: number; impressions: number; ctr: number; orders: number })),
  });
  const list = useQuery({
    queryKey: ["admin", "banners", placement, mock],
    queryFn: async (): Promise<Banner[]> => (mock ? promoMocks.banners(placement === "ALL" ? undefined : placement) : (unwrap(await api.GET("/admin/banners", { params: { query: placement === "ALL" ? {} : { placement } } })) as unknown as Banner[])),
    placeholderData: keepPreviousData,
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin", "banners"] });
  const reorder = useMutation({
    mutationFn: async (ids: string[]) => (mock ? promoMocks.reorder(ids) : unwrap(await api.PUT("/admin/banners/order", { body: { ids } }))),
    onSuccess: refresh,
  });
  const patch = useMutation({
    mutationFn: async ({ b, status }: { b: Banner; status: "DRAFT" | "ACTIVE" }) => {
      const { id, state: _s, impressions: _i, clicks: _c, orders: _o, ctr: _r, imageUrl: _u, ...input } = b;
      return mock ? promoMocks.saveBanner(id!, { ...input, status }) : unwrap(await api.PATCH("/admin/banners/{bannerId}", { params: { path: { bannerId: id! } }, body: { ...input, status } }));
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => (mock ? promoMocks.deleteBanner(id) : unwrap(await api.DELETE("/admin/banners/{bannerId}", { params: { path: { bannerId: id } } }))),
    onSuccess: refresh,
  });
  const items = list.data ?? [];
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const ids = items.map((b) => b.id!);
    const [x] = ids.splice(from, 1);
    ids.splice(to, 0, x!);
    reorder.mutate(ids);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={tn("admin.nav.banners")}
        subtitle={t("subtitle")}
        actions={
          <>
            <Segmented label={t("placement")} value={placement} onChange={setPlacement} options={[{ value: "ALL" as const, label: t("all") }, ...PLACEMENTS.map((p) => ({ value: p, label: t(`placements.${p}`) }))]} />
            <Button onClick={startNew}><Plus aria-hidden size={16} />{t("new")}</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("kpi.active")} value={stats.data ? nf.format(stats.data.activeBanners) : "…"} />
        <StatCard label={t("kpi.impressions")} value={stats.data ? nf.format(stats.data.impressions) : "…"} />
        <StatCard label={t("kpi.ctr")} value={stats.data ? `${nf.format(stats.data.ctr)}٪` : "…"} />
        <StatCard label={t("kpi.orders")} value={stats.data ? nf.format(stats.data.orders) : "…"} />
      </div>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-2">
      <Card className="p-2">
        {list.isPending ? (
          <LoadingState rows={4} columns={5} />
        ) : list.isError ? (
          <ErrorState onRetry={() => list.refetch()} error={list.error} />
        ) : items.length === 0 ? (
          <EmptyState title={t("empty")} action={<Button variant="outline" onClick={startNew}>{t("new")}</Button>} />
        ) : (
          <div className="overflow-x-auto">
          <table className="ms-zebra w-full text-label" aria-label={t("list")}>
            <thead className="text-caption text-muted">
              <tr>
                {(["banner", "title", "placement", "period", "order", "status", "ctr"] as const).map((h) => (
                  <th key={h} className={`px-2 py-2 text-start font-medium ${h === "banner" ? "hidden xl:table-cell" : h === "placement" || h === "period" || h === "ctr" ? "hidden md:table-cell" : ""}`}>{t(`col.${h}`)}</th>
                ))}
                <th className="px-2 py-2"><span className="sr-only">{t("col.actions")}</span></th>
              </tr>
            </thead>
            <tbody>
            {items.map((b, i) => (
              <tr
                key={b.id}
                draggable={placement !== "ALL"}
                onDragStart={() => setDragId(b.id!)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dragId && move(items.findIndex((x) => x.id === dragId), i)}
                aria-label={b.titleAr}
                className={editing.id === b.id ? "outline outline-2 -outline-offset-2 outline-[var(--ms-mint-500)]" : undefined}
              >
                <td className="hidden px-2 py-2 xl:table-cell"><div className="w-28"><BannerPreview b={b} imageUrl={b.imageUrl} locale={locale} adLabel={t("ad")} compact /></div></td>
                <td className="min-w-36 px-2 py-2">
                  <span className="font-semibold">{locale === "ar" ? b.titleAr : b.titleEn}</span>
                  {(b.sponsorStoreId || b.audience === "NEW_USERS") && (
                    <span className="block text-caption text-muted">
                      {[b.sponsorStoreId && t("ad"), b.audience === "NEW_USERS" && t("audiences.NEW_USERS")].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </td>
                <td className="hidden px-2 py-2 text-muted md:table-cell">{t(`placements.${b.placement}`)}</td>
                <td className="hidden px-2 py-2 whitespace-nowrap text-muted md:table-cell">{fmtDate(df, b.startsAt)} – {fmtDate(df, b.endsAt)}</td>
                <td className="px-2 py-2">
                  <span className="inline-flex items-center gap-0.5">
                    <span className="w-5 text-center tabular-nums">{nf.format(i + 1)}</span>
                    {placement !== "ALL" && (
                      <>
                        <Button size="sm" variant="ghost" aria-label={`${t("up")} ${b.titleAr}`} disabled={i === 0 || reorder.isPending} onClick={() => move(i, i - 1)}>↑</Button>
                        <Button size="sm" variant="ghost" aria-label={`${t("down")} ${b.titleAr}`} disabled={i === items.length - 1 || reorder.isPending} onClick={() => move(i, i + 1)}>↓</Button>
                      </>
                    )}
                  </span>
                </td>
                <td className="px-2 py-2"><Badge tone={stateTone[b.state ?? "DRAFT"]}>{t(`states.${b.state ?? "DRAFT"}`)}</Badge></td>
                <td className="hidden px-2 py-2 tabular-nums text-muted md:table-cell">{b.state === "LIVE" || b.ctr ? `${nf.format(b.ctr ?? 0)}٪` : "—"}</td>
                <td className="px-2 py-2">
                  <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing((e) => ({ id: b.id!, draft: b, n: e.n + 1 }))}>{t("editShort")}</Button>
                  {b.status === "ACTIVE" ? (
                    <Button size="sm" variant="ghost" disabled={patch.isPending} onClick={() => patch.mutate({ b, status: "DRAFT" })}>{t("unpublish")}</Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={patch.isPending} onClick={() => patch.mutate({ b, status: "ACTIVE" })}>{t("publish")}</Button>
                  )}
                  <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(b.id!)}>{t("delete")}</Button>
                  </div>
                </td>
              </tr>
            ))}
            </tbody>
          </table>
          </div>
        )}
        {(patch.error as ApiError | null)?.code === "PLACEMENT_FULL" && <p role="alert" className="p-2 text-label text-danger">{t("placementFull")}</p>}
      </Card>
      <span className="text-caption text-muted">{t("maxHint")}</span>
      </div>
      <Editor key={`${editing.id ?? "new"}-${editing.n}`} id={editing.id} initial={editing.draft} onDone={startNew} />
      </div>
    </div>
  );
}
