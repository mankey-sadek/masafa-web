"use client";

import { fmtDate } from "@masafa/utils";
import { ApiError, unwrap, type Offer, type OfferInput } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, DataTable, PageHeader, Segmented } from "@masafa/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTableLabels } from "@/lib/labels";
import { promoMocks } from "@/lib/promo-mocks";
import { storeMocks } from "../merchants/mock-stores";
import type { AdminStore } from "../merchants/stores-list";
import { OfferForm } from "../offers/offer-form";
import { offerTone, useOfferValue } from "../offers/offers-view";
import { Campaigns } from "./campaigns";
import { Templates } from "./templates";

type Tab = "coupons" | "broadcasts" | "banners";

/** التصميم A09: تبويبات أكواد الخصم / الإشعارات الجماعية / البانرات، وزرّا «إشعار جماعي» و«+ كود خصم جديد». */
export function MarketingView() {
  const t = useTranslations("admin.marketing");
  const n = useTranslations("admin.nav");
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("coupons");
  const [editing, setEditing] = useState<{ offer?: Offer; n: number } | null>(null);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={n("marketing")}
        actions={
          <>
            <Button variant="outline" onClick={() => setTab("broadcasts")}>{t("broadcast")}</Button>
            <Button onClick={() => { setTab("coupons"); setEditing((e) => ({ n: (e?.n ?? 0) + 1 })); }}><Plus className="size-[18px]" aria-hidden />{t("newCoupon")}</Button>
          </>
        }
      />
      <Segmented
        className="w-fit"
        label={t("tabs")}
        value={tab}
        onChange={(v) => (v === "banners" ? router.push("/banners") : setTab(v))}
        options={[
          { value: "coupons", label: t("coupons") },
          { value: "broadcasts", label: t("campaigns") },
          { value: "banners", label: n("banners") },
        ]}
      />
      {tab === "coupons" ? (
        <Coupons editing={editing} setEditing={setEditing} />
      ) : (
        <>
          <p className="text-caption text-muted">{t("pushNote")}</p>
          <Campaigns />
          <Templates />
        </>
      )}
    </div>
  );
}

/** أكواد الخصم = العروض اللي ليها كود (من /admin/offers). */
function Coupons({ editing, setEditing }: { editing: { offer?: Offer; n: number } | null; setEditing: (e: { offer?: Offer; n: number } | null) => void }) {
  const t = useTranslations("admin.marketing");
  const o = useTranslations("admin.offers");
  const tp = useTranslations("promos.offer");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const labels = useTableLabels();
  const value = useOfferValue();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [error, setError] = useState<string>();
  const list = useQuery({
    queryKey: ["admin", "offers", "", mock],
    queryFn: async (): Promise<Offer[]> => (mock ? promoMocks.offers() : (unwrap(await api.GET("/admin/offers")) as unknown as Offer[])),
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
      setEditing(null);
      setError(undefined);
      void qc.invalidateQueries({ queryKey: ["admin", "offers"] });
    },
    onError: (e) => setError((e as ApiError).code === "OFFER_CODE_TAKEN" ? tp("codeTaken") : c("error")),
  });
  const coupons = (list.data ?? []).filter((x) => x.code);
  const df = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { day: "numeric", month: "short" });
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  const cols: ColumnDef<Offer>[] = [
    { id: "title", header: t("campaign"), cell: ({ row }) => <span className="font-semibold">{(locale === "ar" ? row.original.titleAr : row.original.titleEn) ?? "—"}</span> },
    { id: "code", header: t("code"), cell: ({ row }) => <span dir="ltr" className="font-mono font-semibold">{row.original.code}</span> },
    { id: "value", header: t("offer"), cell: ({ row }) => value(row.original) },
    { id: "dates", header: t("period"), cell: ({ row }) => <span className="tabular-nums">{fmtDate(df, row.original.startsAt)} – {fmtDate(df, row.original.endsAt)}</span> },
    { id: "used", header: t("uses"), cell: ({ row }) => { const u = (row.original as Offer & { usedCount?: number | null }).usedCount; return u == null ? "—" : <span className="tabular-nums">{nf.format(u)}</span>; } },
    { id: "status", header: o("status"), cell: ({ row }) => <Badge tone={offerTone[row.original.status!]}>{tp(`statuses.${row.original.status}`)}</Badge> },
    { id: "act", header: "", cell: ({ row }) => <Button variant="link" aria-label={`${c("edit")} ${row.original.code}`} onClick={() => setEditing({ offer: row.original, n: (editing?.n ?? 0) + 1 })}>{c("edit")}</Button> },
  ];
  return (
    <div className="flex flex-col gap-4">
      <DataTable columns={cols} data={coupons} getRowId={(r) => r.id!} isLoading={list.isPending} error={list.isError && list.error} onRetry={() => list.refetch()} labels={labels} />
      {editing && (
        <Card className="flex flex-col gap-3" role="region" aria-label={editing.offer ? `${c("edit")} ${editing.offer.code}` : t("newCoupon")}>
          <CardTitle>{editing.offer ? `${c("edit")} ${editing.offer.code}` : t("newCoupon")}</CardTitle>
          <OfferForm
            key={editing.n}
            initial={editing.offer}
            admin
            stores={stores.data ?? []}
            pending={save.isPending}
            error={error}
            onSubmit={(input) => save.mutate(input)}
            extraActions={<Button variant="ghost" onClick={() => setEditing(null)}>{c("cancel")}</Button>}
          />
        </Card>
      )}
    </div>
  );
}
