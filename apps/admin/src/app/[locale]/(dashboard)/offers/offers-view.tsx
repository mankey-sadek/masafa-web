"use client";

import { ApiError, unwrap, type Offer, type OfferInput } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, CardTitle, DataTable, Input, Segmented, useToast } from "@masafa/ui";
import { bpsToPercent, formatMoney } from "@masafa/utils";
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
    <div className="flex gap-1">
      <Button size="sm" variant="brand" aria-label={`${t("approve")} ${o.titleAr}`} disabled={decide.isPending} onClick={() => decide.mutate(true)}>{t("approve")}</Button>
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
  const [status, setStatus] = useState<Status>("PENDING");
  const [editing, setEditing] = useState<{ offer?: Offer } | null>(null);
  const [formError, setFormError] = useState<string>();
  const df = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { day: "numeric", month: "short" });

  const list = useQuery({
    queryKey: ["admin", "offers", status, mock],
    queryFn: async (): Promise<Offer[]> =>
      mock ? promoMocks.offers(status || undefined) : (unwrap(await api.GET("/admin/offers", { params: { query: { status: status || undefined } } })) as unknown as Offer[]),
    placeholderData: keepPreviousData,
  });
  const stores = useQuery({
    queryKey: ["admin", "stores", "picker", mock],
    enabled: !!editing,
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
      setEditing(null);
      setFormError(undefined);
      void qc.invalidateQueries({ queryKey: ["admin", "offers"] });
    },
    onError: (e) => setFormError((e as ApiError).code === "OFFER_CODE_TAKEN" ? tp("codeTaken") : tn("common.error")),
  });

  const cols: ColumnDef<Offer>[] = [
    { id: "title", header: t("offer"), cell: ({ row }) => (
      <span className="flex flex-col">
        <span className="font-semibold">{locale === "ar" ? row.original.titleAr : row.original.titleEn}</span>
        {row.original.code && <span dir="ltr" className="w-fit rounded-full bg-surface-muted px-2 font-mono text-caption">{row.original.code}</span>}
      </span>
    ) },
    { id: "store", header: t("store"), cell: ({ row }) => row.original.storeName ?? tp("allStores") },
    { id: "value", header: t("value"), cell: ({ row }) => value(row.original) },
    { id: "min", header: tp("minOrder"), cell: ({ row }) => (row.original.minOrderAmount ? formatMoney(row.original.minOrderAmount, locale) : "—") },
    { id: "funding", header: t("funding"), cell: ({ row }) => t("fundingSplit", { platform: row.original.platformSharePct ?? 0, merchant: row.original.merchantSharePct ?? 100 - (row.original.platformSharePct ?? 0) }) },
    { id: "dates", header: t("dates"), cell: ({ row }) => `${df.format(new Date(row.original.startsAt))} – ${df.format(new Date(row.original.endsAt))}` },
    { id: "status", header: t("status"), cell: ({ row }) => (
      <span className="flex flex-col gap-0.5">
        <Badge tone={offerTone[row.original.status!]}>{tp(`statuses.${row.original.status}`)}</Badge>
        {row.original.rejectionReason && <span className="text-caption text-muted">{row.original.rejectionReason}</span>}
      </span>
    ) },
    { id: "actions", header: "", cell: ({ row }) => (
      <div className="flex flex-wrap gap-1">
        {row.original.status === "PENDING" && <Decide o={row.original} />}
        <Button size="sm" variant="ghost" onClick={() => setEditing({ offer: row.original })}>{t("edit")}</Button>
      </div>
    ) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h1 font-bold">{tn("admin.nav.offers")}</h1>
          <p className="text-label text-muted">{t("hint")}</p>
        </div>
        {!editing && <Button variant="brand" onClick={() => setEditing({})}>{t("new")}</Button>}
      </div>
      {editing && (
        <Card className="ms-screen-enter flex flex-col gap-3" role="region" aria-label={editing.offer ? t("edit") : t("new")}>
          <CardTitle>{editing.offer ? t("edit") : t("new")}</CardTitle>
          <OfferForm
            key={editing.offer?.id ?? "new"}
            admin
            initial={editing.offer}
            stores={stores.data}
            pending={save.isPending}
            error={formError}
            onSubmit={(input) => save.mutate(input)}
            extraActions={<Button variant="ghost" onClick={() => setEditing(null)}>{tn("common.cancel")}</Button>}
          />
        </Card>
      )}
      <Segmented
        label={t("status")}
        value={status}
        onChange={setStatus}
        options={[{ value: "" as Status, label: tn("common.all") }, ...(["PENDING", "ACTIVE", "DRAFT", "REJECTED"] as const).map((s) => ({ value: s as Status, label: tp(`statuses.${s}`) }))]}
      />
      <DataTable
        columns={cols}
        data={list.data ?? []}
        getRowId={(r) => r.id!}
        isLoading={list.isPending}
        error={list.isError && list.error}
        onRetry={() => list.refetch()}
        onClearFilters={status ? () => setStatus("") : undefined}
        labels={labels}
        pagination={{ page: 1, canPrev: false, canNext: false, onPrev: () => {}, onNext: () => {} }}
      />
    </div>
  );
}
