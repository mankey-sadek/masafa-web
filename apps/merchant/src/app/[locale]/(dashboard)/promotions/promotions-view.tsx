"use client";

import { unwrap, type AdCampaign, type AdPlacement, type AdPlacementKey, type Offer, type OfferInput } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, CardTitle, EmptyState, ErrorState, Input, LoadingState, Select, useToast } from "@masafa/ui";
import { bpsToPercent, formatMoney, parsePounds } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { LayoutGrid, Megaphone, Plus, Search } from "lucide-react";
import { OfferForm } from "@/components/offer-form";
import { merchantPromoMocks } from "@/lib/promo-mocks";

const offerTone: Record<string, NonNullable<BadgeProps["tone"]>> = { DRAFT: "neutral", PENDING: "warning", ACTIVE: "success", SCHEDULED: "info", ENDED: "neutral", REJECTED: "danger" };
const campaignTone: Record<string, NonNullable<BadgeProps["tone"]>> = { PENDING: "warning", APPROVED: "info", ACTIVE: "success", EXHAUSTED: "neutral", ENDED: "neutral", REJECTED: "danger" };
const DAY = 86_400_000;
const PLACEMENT_ICON: Record<string, typeof Megaphone> = { FEATURED_CARD: Megaphone, SEARCH_TOP: Search, STORE_LIST_TOP: LayoutGrid, BANNER_SLOT: LayoutGrid };
const dateInput = (d: Date) => d.toISOString().slice(0, 10);

/** عدد الوحدات المدفوعة للحجز بالوقت: الكسر وحدة كاملة (نفس قاعدة الخادم). */
function units(pricing: AdPlacement["pricing"], start: string, end: string) {
  const days = Math.max(0, (new Date(end).getTime() - new Date(start).getTime()) / DAY);
  return pricing === "PER_WEEK" ? Math.ceil(days / 7) : Math.ceil(days);
}

function Offers({ storeId }: { storeId: string }) {
  const t = useTranslations("merchant.promotions");
  const tp = useTranslations("promos.offer");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<{ offer?: Offer } | null>(null);
  const df = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { day: "numeric", month: "short" });
  const list = useQuery({
    queryKey: ["merchant", "offers", storeId, mock],
    queryFn: async (): Promise<Offer[]> =>
      mock ? merchantPromoMocks.offers() : (unwrap(await api.GET("/merchant/stores/{storeId}/offers", { params: { path: { storeId } } })) as unknown as Offer[]),
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["merchant", "offers", storeId] });
  const save = useMutation({
    mutationFn: async (input: OfferInput) => {
      const id = editing?.offer?.id;
      if (mock) return merchantPromoMocks.saveOffer(id ?? null, input);
      return id
        ? unwrap(await api.PATCH("/merchant/stores/{storeId}/offers/{offerId}", { params: { path: { storeId, offerId: id } }, body: input }))
        : unwrap(await api.POST("/merchant/stores/{storeId}/offers", { params: { path: { storeId } }, body: input }));
    },
    onSuccess: () => {
      setEditing(null);
      refresh();
      toast({ message: t("sentForReview") });
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) =>
      mock ? merchantPromoMocks.deleteOffer(id) : unwrap(await api.DELETE("/merchant/stores/{storeId}/offers/{offerId}", { params: { path: { storeId, offerId: id } } })),
    onSuccess: refresh,
  });
  const value = (o: Offer) =>
    o.type === "PERCENT"
      ? o.maxDiscount
        ? tp("valueShort.PERCENT_CAP", { pct: bpsToPercent(o.value ?? 0), cap: formatMoney(o.maxDiscount, locale) })
        : tp("valueShort.PERCENT", { pct: bpsToPercent(o.value ?? 0) })
      : o.type === "FIXED"
        ? tp("valueShort.FIXED", { amount: formatMoney(o.value ?? 0, locale) })
        : tp(`types.${o.type}`);

  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("offers")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>{t("offers")}</CardTitle>
        {!editing && <Button size="sm" onClick={() => setEditing({})}><Plus aria-hidden size={14} />{t("newOffer")}</Button>}
      </div>
      {editing && (
        <OfferForm
          key={editing.offer?.id ?? "new"}
          initial={editing.offer}
          pending={save.isPending}
          error={save.isError ? c("error") : undefined}
          onSubmit={(input) => save.mutate(input)}
          extraActions={<Button variant="ghost" onClick={() => setEditing(null)}>{c("cancel")}</Button>}
        />
      )}
      {list.isPending ? (
        <LoadingState rows={3} columns={4} />
      ) : list.isError ? (
        <ErrorState onRetry={() => list.refetch()} error={list.error} />
      ) : list.data.length === 0 ? (
        <EmptyState title={t("noOffers")} hint={t("noOffersHint")} />
      ) : (
        <ul className="ms-stagger flex flex-col">
          {list.data.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-2 last:border-0">
              <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-full bg-[var(--ms-mint-500)] px-2.5 py-0.5 text-caption font-bold text-black">{value(o)}</span>
              <div className="flex min-w-0 flex-col">
                <span className="font-semibold">{locale === "ar" ? o.titleAr : o.titleEn}</span>
                <span className="text-caption text-muted">
                  {df.format(new Date(o.startsAt))} – {df.format(new Date(o.endsAt))}
                  {o.code && <span dir="ltr" className="ms-2 rounded-full bg-surface-muted px-2 font-mono">{o.code}</span>}
                </span>
                {o.rejectionReason && <span className="text-caption text-danger">{t("rejectedBecause", { reason: o.rejectionReason })}</span>}
              </div>
              </div>
              <div className="flex items-center gap-1">
                <Badge tone={offerTone[o.status!]}>{tp(`statuses.${o.status}`)}</Badge>
                <Button size="sm" variant="ghost" onClick={() => setEditing({ offer: o })}>{t("edit")}</Button>
                <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(o.id!)}>{t("delete")}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-caption text-muted">{t("editHint")}</p>
    </Card>
  );
}

function Promote({ storeId, placements }: { storeId: string; placements: AdPlacement[] }) {
  const t = useTranslations("merchant.promotions");
  const ta = useTranslations("promos.ads");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const available = placements.filter((p) => p.isActive);
  const [key, setKey] = useState<AdPlacementKey | "">(available[0]?.key ?? "");
  const [start, setStart] = useState(dateInput(new Date(Date.now() + DAY)));
  const [end, setEnd] = useState(dateInput(new Date(Date.now() + 8 * DAY)));
  const [budget, setBudget] = useState("");
  const [error, setError] = useState<string>();
  const p = available.find((x) => x.key === key);
  const startsAt = new Date(`${start}T00:00:00`).toISOString();
  const endsAt = new Date(`${end}T23:59:59`).toISOString();
  const perClick = p?.pricing === "PER_CLICK";
  const estimate = p && !perClick ? (p.price ?? 0) * units(p.pricing, startsAt, endsAt) : null;
  const send = useMutation({
    mutationFn: async (body: { placement: AdPlacementKey; startsAt: string; endsAt: string; budget?: number }) =>
      mock ? merchantPromoMocks.requestCampaign(body) : unwrap(await api.POST("/merchant/stores/{storeId}/ad-campaigns", { params: { path: { storeId } }, body })),
    onSuccess: () => {
      setError(undefined);
      setBudget("");
      void qc.invalidateQueries({ queryKey: ["merchant", "ad-campaigns", storeId] });
      toast({ message: t("campaignSent") });
    },
    onError: () => setError(c("error")),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!p) return;
    if (new Date(endsAt) <= new Date(startsAt)) return setError(t("datesInvalid"));
    const b = perClick ? parsePounds(budget) : undefined;
    if (perClick && (!b || b <= 0)) return setError(t("budgetRequired"));
    send.mutate({ placement: p.key!, startsAt, endsAt, ...(b ? { budget: b } : {}) });
  };
  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("promote")}>
      <CardTitle>{t("promote")}</CardTitle>
      <p className="text-label text-muted">{t("promoteHint")}</p>
      <form className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={submit} aria-label={t("promote")}>
        <fieldset className="flex flex-col gap-2 sm:col-span-2">
          <legend className="mb-1 text-label font-semibold">{t("placement")}</legend>
          {available.map((x) => {
            const Icon = PLACEMENT_ICON[x.key!] ?? Megaphone;
            const on = key === x.key;
            return (
              <label key={x.key} className={`flex cursor-pointer items-center gap-3 rounded-[14px] p-3 ${on ? "bg-white ring-2 ring-[var(--ms-mint-500)]" : "bg-white/60 ring-1 ring-[var(--ms-border)] hover:bg-white"}`}>
                <input type="radio" name="placement" className="size-5" value={x.key} checked={on} onChange={() => setKey(x.key!)} />
                <span className="flex flex-1 flex-col">
                  <span className="text-label font-bold">{ta(`placements.${x.key}`)}</span>
                  <span className="text-caption text-muted">{formatMoney(x.price ?? 0, locale)} / {ta(`pricing.${x.pricing}`)}</span>
                </span>
                <Icon aria-hidden size={18} className="text-muted" />
              </label>
            );
          })}
        </fieldset>
        <Input type="date" label={t("from")} value={start} min={dateInput(new Date())} onChange={(e) => setStart(e.target.value)} />
        <Input type="date" label={t("to")} value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        {perClick ? (
          <Input label={t("budget")} inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />
        ) : (
          <div className="flex flex-col justify-end gap-1 text-label">
            <span className="text-muted">{t("estimate")}</span>
            <span className="text-h3 font-bold tabular-nums">{estimate !== null ? formatMoney(estimate, locale) : "—"}</span>
          </div>
        )}
        {p && (p.used ?? 0) >= (p.capacity ?? 1) && <p className="text-caption text-warning sm:col-span-2">{t("full")}</p>}
        {error && <p role="alert" className="text-label text-danger sm:col-span-2">{error}</p>}
        <div className="sm:col-span-2">
          <Button type="submit" className="w-full" disabled={send.isPending || !p}>{t("sendRequest")}</Button>
        </div>
      </form>
      <p className="text-caption text-muted">{t("billingHint")}</p>
    </Card>
  );
}

function Campaigns({ storeId }: { storeId: string }) {
  const t = useTranslations("merchant.promotions");
  const ta = useTranslations("promos.ads");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  const df = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { day: "numeric", month: "short" });
  const q = useQuery({
    queryKey: ["merchant", "ad-campaigns", storeId, mock],
    queryFn: async (): Promise<AdCampaign[]> =>
      mock ? merchantPromoMocks.campaigns() : (unwrap(await api.GET("/merchant/stores/{storeId}/ad-campaigns", { params: { path: { storeId } } })) as unknown as AdCampaign[]),
  });
  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("performance")}>
      <CardTitle>{t("performance")}</CardTitle>
      {q.isPending ? (
        <LoadingState rows={2} columns={6} />
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} error={q.error} />
      ) : q.data.length === 0 ? (
        <EmptyState title={t("noCampaigns")} />
      ) : (
        <div className="overflow-x-auto">
          <table className="ms-zebra w-full text-body">
            <thead className="text-muted">
              <tr>
                {["placement", "dates", "spend", "impressions", "clicks", "orders", "status"].map((h) => <th key={h} className="px-3 py-2 text-start font-medium whitespace-nowrap">{t(`cols.${h}`)}</th>)}
              </tr>
            </thead>
            <tbody>
              {q.data.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2 whitespace-nowrap">{ta(`placements.${c.placement}`)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{df.format(new Date(c.startsAt!))} – {df.format(new Date(c.endsAt!))}</td>
                  <td className="px-3 py-2 whitespace-nowrap tabular-nums">{formatMoney(c.spent ?? 0, locale)} / {formatMoney(c.budget ?? 0, locale)}</td>
                  <td className="px-3 py-2 tabular-nums">{nf.format(c.impressions ?? 0)}</td>
                  <td className="px-3 py-2 tabular-nums">{nf.format(c.clicks ?? 0)}</td>
                  <td className="px-3 py-2 tabular-nums">{nf.format(c.orders ?? 0)}</td>
                  <td className="px-3 py-2">
                    <Badge tone={campaignTone[c.status!]}>{ta(`statuses.${c.status}`)}</Badge>
                    {c.rejectionReason && <span className="block text-caption text-muted">{c.rejectionReason}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function PromotionsView({ storeId }: { storeId: string }) {
  const { api, mock } = useApi();
  const placements = useQuery({
    queryKey: ["merchant", "ad-placements", mock],
    queryFn: async (): Promise<AdPlacement[]> => (mock ? merchantPromoMocks.placements() : (unwrap(await api.GET("/merchant/ad-placements")) as unknown as AdPlacement[])),
    staleTime: 5 * 60_000,
  });
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <Offers storeId={storeId} />
        {placements.data && <Promote storeId={storeId} placements={placements.data} />}
      </div>
      <Campaigns storeId={storeId} />
    </div>
  );
}
