"use client";

import { ApiError, unwrap, type Offer, type OfferInput } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, CardTitle, DataTable, FilterPill, Input, StatCard, useToast , PageHeader } from "@masafa/ui";
import { Plus } from "lucide-react";
import { bpsToPercent, formatMoney, fmtDate } from "@masafa/utils";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useTableLabels } from "@/lib/labels";
import { promoMocks } from "@/lib/promo-mocks";
import { storeMocks } from "../merchants/mock-stores";
import type { AdminStore } from "../merchants/stores-list";
import { OfferForm } from "./offer-form";

type Status = "" | "PENDING" | "ACTIVE" | "DRAFT" | "REJECTED";
export const offerTone: Record<string, NonNullable<BadgeProps["tone"]>> = { DRAFT: "neutral", PENDING: "warning", ACTIVE: "success", SCHEDULED: "info", ENDED: "neutral", REJECTED: "danger" };

export function useOfferValue() {
  const t = useTranslations("promos.offer");
  const locale = useLocale() as "ar" | "en";
  return (o: Offer) =>
    o.type === "PERCENT"
      ? o.maxDiscount
        ? t("valueShort.PERCENT_CAP", { pct: bpsToPercent(o.value ?? 0), cap: formatMoney(o.maxDiscount, locale) })
        : t("valueShort.PERCENT", { pct: bpsToPercent(o.value ?? 0) })
      : o.type === "FIXED"
        ? t("valueShort.FIXED", { amount: formatMoney(o.value ?? 0, locale) })
        : t(`types.${o.type}`);
}

function Decide({ o }: { o: Offer }) {
  const t = useTranslations("admin.offers");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const id = o.id!;
  const decide = useMutation({
    mutationFn: async (approve: boolean) => {
      if (mock) return promoMocks.decideOffer(id, approve, reason);
      return approve
        ? unwrap(await api.POST("/admin/offers/{offerId}/approve", { params: { path: { offerId: id } } }))
        : unwrap(await api.POST("/admin/offers/{offerId}/reject", { params: { path: { offerId: id } }, body: { reason } }));
    },
    onSuccess: (_, approve) => {
      void qc.invalidateQueries({ queryKey: ["admin", "offers"] });
      toast({ message: approve ? t("approved", { title: o.titleAr }) : t("rejected", { title: o.titleAr }) });
    },
  });
  if (rejecting)
    return (
      <div className="flex flex-wrap items-center gap-1">
        <Input aria-label={t("reason")} placeholder={t("reason")} value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-9" />
        <Button size="sm" variant="danger" disabled={decide.isPending || !reason.trim()} onClick={() => decide.mutate(false)}>{t("reject")}</Button>
        <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>{c("cancel")}</Button>
      </div>
    );
  return (
    <div className="flex flex-col items-start gap-1">
      <Button size="sm" variant="primary" aria-label={`${t("approve")} ${o.titleAr}`} disabled={decide.isPending} onClick={() => decide.mutate(true)}>{t("approve")}</Button>
      <Button size="sm" variant="ghost" onClick={() => setRejecting(true)}>{t("reject")}</Button>
    </div>
  );
}

export function OffersView() {
  const t = useTranslations("admin.offers");
  const tp = useTranslations("promos.offer");
  const tn = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const labels = useTableLabels();
  const value = useOfferValue();
  const [status, setStatus] = useState<Status>("");
  const [kind, setKind] = useState<"" | "DISCOUNT" | "FREE_DELIVERY" | "BOGO">("");
  // التصميم 18: نموذج «عرض جديد» ظاهر تحت الجدول دائمًا.
  const [editing, setEditing] = useState<{ offer?: Offer; n: number }>({ n: 0 });
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { maximumFractionDigits: 1 });
  const [formError, setFormError] = useState<string>();
  const df = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { day: "numeric", month: "short" });

  const list = useQuery({
    queryKey: ["admin", "offers", status, mock],
    queryFn: async (): Promise<Offer[]> =>
      mock ? promoMocks.offers(status || undefined) : (unwrap(await api.GET("/admin/offers", { params: { query: { status: status || undefined } } })) as unknown as Offer[]),
    placeholderData: keepPreviousData,
  });
  const stats = useQuery({
    queryKey: ["admin", "offers", "stats", mock],
    queryFn: async (): Promise<OfferStats | null> => {
      if (mock) return promoMocks.offerStats();
      // الحقول المشتقة من الطلبات قد تكون null لو خدمة الطلبات لا ترد؛ نعرض «—».
      const { data } = await api.GET("/admin/offers/stats");
      return (data as OfferStats | undefined) ?? null;
    },
    retry: false,
  });
  const active = useQuery({
    queryKey: ["admin", "offers", "ACTIVE", mock],
    queryFn: async (): Promise<Offer[]> =>
      mock ? promoMocks.offers("ACTIVE") : (unwrap(await api.GET("/admin/offers", { params: { query: { status: "ACTIVE" } } })) as unknown as Offer[]),
  });
  const stores = useQuery({
    queryKey: ["admin", "stores", "picker", mock],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const r = mock ? await storeMocks.list("", "ACTIVE") : (unwrap(await api.GET("/admin/stores", { params: { query: { status: "ACTIVE", limit: 100 } } })) as unknown as { items: AdminStore[] });
      return r.items.map((s) => ({ id: s.id, name: locale === "ar" ? s.nameAr : s.nameEn }));
    },
  });
  const save = useMutation({
    mutationFn: async (input: OfferInput) => {
      const id = editing?.offer?.id;
      if (mock) return promoMocks.saveOffer(id ?? null, input);
      return id
        ? unwrap(await api.PATCH("/admin/offers/{offerId}", { params: { path: { offerId: id } }, body: input }))
        : unwrap(await api.POST("/admin/offers", { body: input }));
    },
    onSuccess: () => {
      setEditing((e) => ({ n: e.n + 1 }));
      setFormError(undefined);
      void qc.invalidateQueries({ queryKey: ["admin", "offers"] });
    },
    onError: (e) => setFormError((e as ApiError).code === "OFFER_CODE_TAKEN" ? tp("codeTaken") : tn("common.error")),
  });

  const cols: ColumnDef<Offer>[] = [
    { id: "store", header: t("store"), meta: { wrap: true }, cell: ({ row }) => <span className="font-semibold">{row.original.storeName ?? tp("allStores")}</span> },
    { id: "title", header: t("offer"), meta: { wrap: true }, cell: ({ row }) => (
      <span className="flex flex-col items-start gap-1">
        <span className="rounded-full bg-[var(--ms-mint-500)] px-2.5 py-0.5 text-caption font-bold text-black">{value(row.original)}</span>
        <span className="text-caption text-muted">{locale === "ar" ? row.original.titleAr : row.original.titleEn}</span>
        {row.original.code && <span dir="ltr" className="w-fit rounded-full bg-surface-muted px-2 font-mono text-caption">{row.original.code}</span>}
      </span>
    ) },
    { id: "scope", header: t("scope"), meta: { wrap: true }, cell: ({ row }) => t(`scopes.${row.original.scope ?? "ALL"}`) },
    { id: "limit", header: t("limit"), meta: { wrap: true }, cell: ({ row }) => (
      <span className="flex flex-col text-caption">
        {row.original.maxDiscount ? <span>{t("maxShort", { amount: formatMoney(row.original.maxDiscount, locale) })}</span> : null}
        {row.original.minOrderAmount ? <span className="text-muted">{t("minShort", { amount: formatMoney(row.original.minOrderAmount, locale) })}</span> : null}
        {!row.original.maxDiscount && !row.original.minOrderAmount && "—"}
      </span>
    ) },
    { id: "funding", header: t("funding"), cell: ({ row }) => {
      const pl = row.original.platformSharePct ?? 0;
      return (
        <span className="flex flex-col text-caption" title={t("fundingSplit", { platform: pl, merchant: row.original.merchantSharePct ?? 100 - pl })}>
          <span>{t("platformPct", { n: pl })}</span>
          <span className="text-muted">{t("merchantPct", { n: row.original.merchantSharePct ?? 100 - pl })}</span>
        </span>
      );
    } },
    { id: "dates", header: t("dates"), cell: ({ row }) => (
      <span className="flex flex-col whitespace-nowrap text-caption">
        <span>{fmtDate(df, row.original.startsAt)} –</span>
        <span>{fmtDate(df, row.original.endsAt)}</span>
      </span>
    ) },
    { id: "used", header: t("used"), cell: ({ row }) => {
      const u = (row.original as Offer & { usedCount?: number | null }).usedCount;
      return u == null ? "—" : <span className="tabular-nums">{nf.format(u)}</span>;
    } },
    { id: "status", header: t("status"), meta: { wrap: true }, cell: ({ row }) => (
      <span className="flex flex-col gap-0.5">
        <Badge tone={offerTone[row.original.status!]}>{tp(`statuses.${row.original.status}`)}</Badge>
        {row.original.rejectionReason && <span className="text-caption text-muted">{row.original.rejectionReason}</span>}
      </span>
    ) },
    { id: "actions", header: "", meta: { wrap: true }, cell: ({ row }) => (
      <div className="flex flex-col items-start gap-1">
        {row.original.status === "PENDING" && <Decide o={row.original} />}
        <Button size="sm" variant="ghost" onClick={() => setEditing((e) => ({ offer: row.original, n: e.n + 1 }))}>{t("edit")}</Button>
      </div>
    ) },
  ];
  const ofKind = (o: Offer) => !kind || (kind === "DISCOUNT" ? o.type === "PERCENT" || o.type === "FIXED" : o.type === kind);
  const money = (v?: number | null) => (v == null ? "—" : formatMoney(v, locale));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("title")}
        subtitle={t("hint")}
        actions={
          <>
            <div role="group" aria-label={t("kind")} className="flex flex-wrap gap-2">
              {(["", "DISCOUNT", "FREE_DELIVERY", "BOGO"] as const).map((k) => (
                <FilterPill key={k} selected={kind === k} onClick={() => setKind(k)}>{t(`kinds.${k || "ALL"}`)}</FilterPill>
              ))}
            </div>
            <Button onClick={() => { setEditing((e) => ({ n: e.n + 1 })); document.getElementById("offer-editor")?.scrollIntoView({ behavior: "smooth" }); }}><Plus aria-hidden size={16} />{t("new")}</Button>
          </>
        }
      />
      <div className="ms-stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("kpi.active")} value={nf.format(stats.data?.activeOffers ?? active.data?.length ?? 0)} hint={t("kpi.activeHint")} />
        <StatCard label={t("kpi.withOffers")} value={stats.data?.ordersWithOfferPct == null ? "—" : `${nf.format(stats.data.ordersWithOfferPct)}٪`} hint={t("kpi.withOffersHint")} />
        <StatCard label={t("kpi.platformCost")} value={money(stats.data?.platformCost)} hint={t("kpi.monthHint")} />
        <StatCard label={t("kpi.merchantCost")} value={money(stats.data?.merchantCost)} hint={t("kpi.monthHint")} />
      </div>
      <div role="group" aria-label={t("status")} className="flex flex-wrap gap-2">
        {(["", "PENDING", "ACTIVE", "DRAFT", "REJECTED"] as const).map((st) => (
          <FilterPill key={st} selected={status === st} onClick={() => setStatus(st as Status)}>{st ? tp(`statuses.${st}`) : tn("common.all")}</FilterPill>
        ))}
      </div>
      <DataTable
        columns={cols}
        data={(list.data ?? []).filter(ofKind)}
        getRowId={(r) => r.id!}
        isLoading={list.isPending}
        error={list.isError && list.error}
        onRetry={() => list.refetch()}
        onClearFilters={status || kind ? () => { setStatus(""); setKind(""); } : undefined}
        labels={labels}
        pagination={{ page: 1, canPrev: false, canNext: false, onPrev: () => {}, onNext: () => {} }}
      />
      <Card id="offer-editor" className="flex flex-col gap-3" role="region" aria-label={editing.offer ? t("edit") : t("new")}>
        <CardTitle>{editing.offer ? t("edit") : t("new")}</CardTitle>
        <OfferForm
          key={`${editing.offer?.id ?? "new"}-${editing.n}`}
          admin
          initial={editing.offer}
          stores={stores.data}
          pending={save.isPending}
          error={formError}
          onSubmit={(input) => save.mutate(input)}
          extraActions={editing.offer ? <Button variant="ghost" onClick={() => setEditing((e) => ({ n: e.n + 1 }))}>{tn("common.cancel")}</Button> : undefined}
        />
      </Card>
    </div>
  );
}

interface OfferStats { activeOffers?: number; ordersWithOffer?: number | null; ordersWithOfferPct?: number | null; platformCost?: number | null; merchantCost?: number | null }
