"use client";

import { ApiError, unwrap, type AdCampaign, type AdPlacement, type Banner } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, CardTitle, DataTable, FilterPill, Input, Select, useToast , PageHeader } from "@masafa/ui";
import { formatMoney, formatNumber, parsePounds, fmtDate } from "@masafa/utils";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { LayoutGrid, Image as ImageIcon, Search, Sparkles } from "lucide-react";
import { useTableLabels } from "@/lib/labels";
import { promoMocks } from "@/lib/promo-mocks";

export const campaignTone: Record<string, NonNullable<BadgeProps["tone"]>> = { PENDING: "warning", APPROVED: "info", ACTIVE: "success", EXHAUSTED: "neutral", ENDED: "neutral", REJECTED: "danger" };

const PLACEMENT_ICON: Record<string, ReactNode> = {
  FEATURED_CARD: <Sparkles className="size-4" aria-hidden />,
  SEARCH_TOP: <Search className="size-4" aria-hidden />,
  BANNER_SLOT: <ImageIcon className="size-4" aria-hidden />,
  STORE_LIST_TOP: <LayoutGrid className="size-4" aria-hidden />,
};

/** مكان إعلاني (التصميم 17): أيقونة، الحالة (متاح/مكتمل/موقوف)، الوصف، السعر، ونسبة الإشغال. */
function PlacementCard({ p }: { p: AdPlacement }) {
  const t = useTranslations("admin.ads");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String((p.price ?? 0) / 100));
  const [capacity, setCapacity] = useState(String(p.capacity ?? 1));
  const save = useMutation({
    mutationFn: async (body: { price: number; capacity: number }) =>
      mock ? promoMocks.setPlacement(p.key!, body) : unwrap(await api.PUT("/admin/ad-placements/{key}", { params: { path: { key: p.key! } }, body })),
    onSuccess: () => {
      setEditing(false);
      void qc.invalidateQueries({ queryKey: ["admin", "ad-placements"] });
    },
  });
  const used = p.used ?? 0;
  const cap = p.capacity ?? 1;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const pr = parsePounds(price);
    const cp = Number(capacity);
    if (!pr || pr <= 0 || !Number.isInteger(cp) || cp < 1 || cp > 50) return;
    save.mutate({ price: pr, capacity: cp });
  };
  return (
    <Card className="flex flex-col gap-2" role="region" aria-label={t(`placements.${p.key}`)}>
      <div className="flex items-start justify-between gap-2">
        <CardTitle className="flex items-center gap-1.5">{PLACEMENT_ICON[p.key!]}{t(`placements.${p.key}`)}</CardTitle>
        {!p.isActive ? <Badge tone="neutral">{t("paused")}</Badge> : used >= cap ? <Badge tone="warning">{t("full")}</Badge> : <Badge tone="success">{t("available")}</Badge>}
      </div>
      {t.has(`placementHints.${p.key}`) && <p className="text-caption text-muted">{t(`placementHints.${p.key}`)}</p>}
      <span className="text-h3 font-bold tabular-nums">
        {formatMoney(p.price ?? 0, locale)} <span className="text-label font-normal text-muted">/ {t(`pricing.${p.pricing}`)}</span>
      </span>
      <div className="flex flex-col gap-1">
        <div className="h-2 overflow-hidden rounded-full bg-surface-muted" role="meter" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={used} aria-label={t("fill")}>
          <div className="ms-bar-grow h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (used / cap) * 100)}%` }} />
        </div>
        <span className="text-caption text-muted">{t("used", { used: formatNumber(used, locale), cap: formatNumber(cap, locale) })}</span>
      </div>
      {editing ? (
        <form className="flex flex-wrap items-end gap-2" onSubmit={submit}>
          <div className="w-28"><Input label={t("price")} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
          <div className="w-20"><Input label={t("capacity")} inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value)} /></div>
          <Button type="submit" size="sm" disabled={save.isPending}>{c("save")}</Button>
        </form>
      ) : (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setEditing(true)}>{t("editPrice")}</Button>
      )}
    </Card>
  );
}

function CampaignActions({ c: camp, banners }: { c: AdCampaign; banners: Banner[] }) {
  const t = useTranslations("admin.ads");
  const cm = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const [mode, setMode] = useState<"idle" | "approve" | "reject">("idle");
  const [bannerId, setBannerId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const id = camp.id!;
  const act = useMutation({
    mutationFn: async (action: "approve" | "reject" | "end") => {
      if (mock) return promoMocks.decideCampaign(id, action, { bannerId: bannerId || undefined, reason: reason || undefined });
      const path = { params: { path: { campaignId: id } } };
      if (action === "approve") return unwrap(await api.POST("/admin/ad-campaigns/{campaignId}/approve", { ...path, body: bannerId ? { bannerId } : {} }));
      if (action === "reject") return unwrap(await api.POST("/admin/ad-campaigns/{campaignId}/reject", { ...path, body: { reason } }));
      return unwrap(await api.POST("/admin/ad-campaigns/{campaignId}/end", path));
    },
    onSuccess: (_, action) => {
      setMode("idle");
      setError(undefined);
      void qc.invalidateQueries({ queryKey: ["admin", "ad-campaigns"] });
      void qc.invalidateQueries({ queryKey: ["admin", "ad-placements"] });
      toast({ message: t(`done.${action}`, { store: camp.storeName ?? "" }) });
    },
    onError: (e) => {
      const code = (e as ApiError).code;
      setError(code === "BANNER_REQUIRED" ? t("bannerRequired") : code === "PLACEMENT_FULL" ? t("placementFull") : code === "CAMPAIGN_EXPIRED" ? t("expired") : cm("error"));
    },
  });
  if (camp.status === "PENDING") {
    if (mode === "approve" && camp.placement === "BANNER_SLOT")
      return (
        <div className="flex flex-wrap items-end gap-2">
          <Select label={t("pickBanner")} value={bannerId} onChange={(e) => setBannerId(e.target.value)}>
            <option value="">—</option>
            {banners.filter((b) => b.sponsorStoreId === camp.storeId).map((b) => <option key={b.id} value={b.id}>{b.titleAr}</option>)}
          </Select>
          <Button size="sm" variant="primary" disabled={act.isPending} onClick={() => act.mutate("approve")}>{t("approve")}</Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("idle")}>{cm("cancel")}</Button>
          {error && <span role="alert" className="w-full text-caption text-danger">{error}</span>}
        </div>
      );
    if (mode === "reject")
      return (
        <div className="flex flex-wrap items-end gap-2">
          <Input aria-label={t("reason")} placeholder={t("reason")} value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-9" />
          <Button size="sm" variant="danger" disabled={act.isPending || !reason.trim()} onClick={() => act.mutate("reject")}>{t("reject")}</Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("idle")}>{cm("cancel")}</Button>
          {error && <span role="alert" className="w-full text-caption text-danger">{error}</span>}
        </div>
      );
    return (
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="primary" disabled={act.isPending} onClick={() => (camp.placement === "BANNER_SLOT" ? setMode("approve") : act.mutate("approve"))}>{t("approve")}</Button>
        <Button size="sm" variant="ghost" onClick={() => setMode("reject")}>{t("reject")}</Button>
        {error && <span role="alert" className="w-full text-caption text-danger">{error}</span>}
      </div>
    );
  }
  if (camp.status === "ACTIVE" || camp.status === "APPROVED")
    return <Button size="sm" variant="ghost" disabled={act.isPending} onClick={() => act.mutate("end")}>{t("end")}</Button>;
  return camp.rejectionReason ? <span className="text-caption text-muted">{camp.rejectionReason}</span> : null;
}

export function AdsView() {
  const t = useTranslations("admin.ads");
  const tn = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const labels = useTableLabels();
  const [status, setStatus] = useState<"" | "PENDING" | "APPROVED" | "ENDED" | "REJECTED">("");
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  const df = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { day: "numeric", month: "short" });
  const placements = useQuery({
    queryKey: ["admin", "ad-placements", mock],
    queryFn: async (): Promise<AdPlacement[]> => (mock ? promoMocks.placements() : (unwrap(await api.GET("/admin/ad-placements")) as unknown as AdPlacement[])),
  });
  const campaigns = useQuery({
    queryKey: ["admin", "ad-campaigns", status, mock],
    queryFn: async (): Promise<AdCampaign[]> =>
      mock ? promoMocks.campaigns(status || undefined) : (unwrap(await api.GET("/admin/ad-campaigns", { params: { query: { status: status || undefined } } })) as unknown as AdCampaign[]),
    placeholderData: keepPreviousData,
  });
  const pending = useQuery({
    queryKey: ["admin", "ad-campaigns", "PENDING", mock],
    queryFn: async (): Promise<AdCampaign[]> =>
      mock ? promoMocks.campaigns("PENDING") : (unwrap(await api.GET("/admin/ad-campaigns", { params: { query: { status: "PENDING" } } })) as unknown as AdCampaign[]),
  });
  const banners = useQuery({
    queryKey: ["admin", "banners", "HOME_TOP", mock],
    queryFn: async (): Promise<Banner[]> => (mock ? promoMocks.banners("HOME_TOP") : (unwrap(await api.GET("/admin/banners", { params: { query: { placement: "HOME_TOP" } } })) as unknown as Banner[])),
  });
  const cols: ColumnDef<AdCampaign>[] = [
    { id: "store", header: t("store"), meta: { wrap: true }, cell: ({ row }) => <span className="font-semibold">{row.original.storeName ?? row.original.storeId?.slice(0, 8)}</span> },
    { id: "placement", header: t("placement"), meta: { wrap: true }, cell: ({ row }) => t(`placements.${row.original.placement}`) },
    { id: "dates", header: t("dates"), cell: ({ row }) => `${fmtDate(df, row.original.startsAt!)} – ${fmtDate(df, row.original.endsAt!)}` },
    { id: "spend", header: t("spend"), meta: { wrapHeader: true }, cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.spent ?? 0, locale)} / {formatMoney(row.original.budget ?? 0, locale)}</span> },
    { id: "impressions", header: t("impressions"), cell: ({ row }) => nf.format(row.original.impressions ?? 0) },
    { id: "clicks", header: t("clicks"), meta: { xlOnly: true }, cell: ({ row }) => nf.format(row.original.clicks ?? 0) },
    { id: "orders", header: t("orders"), meta: { xlOnly: true }, cell: ({ row }) => nf.format(row.original.orders ?? 0) },
    { id: "status", header: t("status"), cell: ({ row }) => <Badge tone={campaignTone[row.original.status!]}>{t(`statuses.${row.original.status}`)}</Badge> },
    { id: "actions", header: "", meta: { wrap: true }, cell: ({ row }) => <CampaignActions c={row.original} banners={banners.data ?? []} /> },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tn("admin.nav.ads")} subtitle={t("subtitle")} />
      <div className="ms-stagger grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(placements.data ?? []).map((p) => <PlacementCard key={p.key} p={p} />)}
      </div>
      <section className="flex flex-col gap-3" aria-labelledby="campaigns">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="campaigns" className="text-h2 font-bold">{t("campaigns")}</h2>
          <div role="group" aria-label={t("status")} className="flex flex-wrap gap-2">
            {(["", "PENDING", "APPROVED", "ENDED", "REJECTED"] as const).map((st) => (
              <FilterPill key={st} selected={status === st} onClick={() => setStatus(st)}>
                {st === "" ? t("allCampaigns") : st === "PENDING" && pending.data?.length ? t("pendingN", { n: formatNumber(pending.data.length, locale) }) : st === "APPROVED" ? t("activeTab") : t(`statuses.${st}`)}
              </FilterPill>
            ))}
          </div>
        </div>
        <DataTable
          columns={cols}
          data={campaigns.data ?? []}
          getRowId={(r) => r.id!}
          isLoading={campaigns.isPending}
          error={campaigns.isError && campaigns.error}
          onRetry={() => campaigns.refetch()}
          onClearFilters={status ? () => setStatus("") : undefined}
          labels={labels}
          pagination={{ page: 1, canPrev: false, canNext: false, onPrev: () => {}, onNext: () => {} }}
        />
      </section>
    </div>
  );
}
