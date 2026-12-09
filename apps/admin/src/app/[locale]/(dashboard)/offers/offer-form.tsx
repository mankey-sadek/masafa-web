"use client";
/* نسخة مطابقة لـ apps/merchant/src/components/offer-form.tsx: غيّر الاثنين معًا. */

import type { Offer, OfferInput, OfferType } from "@masafa/api";
import { Button, Input, Select } from "@masafa/ui";
import { bpsToPercent, parsePounds, percentToBps } from "@masafa/utils";
import { useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";

export const OFFER_TYPES: OfferType[] = ["PERCENT", "FIXED", "FREE_DELIVERY", "BOGO"];
const toLocalInput = (iso?: string) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");
const fromLocalInput = (v: string) => new Date(v).toISOString();
const pounds = (p?: number | null) => (p ? String(p / 100) : "");

/**
 * نموذج العرض المشترك بين الإدارة والتاجر. النطاق هنا ALL فقط (أصناف/أقسام بعينها لاحقًا)،
 * و1+1 يحتاج أصنافًا لذا لا يُعرض إلا لو العرض الأصلي عليه أصناف.
 */
export function OfferForm({ initial, admin, stores, onSubmit, pending, error, extraActions }: {
  initial?: Offer;
  admin?: boolean;
  stores?: { id: string; name: string }[];
  onSubmit: (input: OfferInput) => void;
  pending?: boolean;
  error?: string;
  extraActions?: ReactNode;
}) {
  const t = useTranslations("promos.offer");
  const [v, setV] = useState({
    storeId: initial?.storeId ?? "",
    code: initial?.code ?? "",
    type: (initial?.type ?? "PERCENT") as OfferType,
    value: initial?.type === "PERCENT" ? String(bpsToPercent(initial.value ?? 0)) : pounds(initial?.value),
    maxDiscount: pounds(initial?.maxDiscount),
    minOrder: pounds(initial?.minOrderAmount),
    platformSharePct: String(initial?.platformSharePct ?? 0),
    firstOrderOnly: initial?.firstOrderOnly ?? false,
    isPublic: initial?.isPublic ?? false,
    titleAr: initial?.titleAr ?? "",
    titleEn: initial?.titleEn ?? "",
    startsAt: initial?.startsAt ?? new Date().toISOString(),
    endsAt: initial?.endsAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString(),
  });
  const [localError, setLocalError] = useState<string>();
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));
  const types = OFFER_TYPES.filter((x) => x !== "BOGO" || initial?.type === "BOGO");

  const submit = (draft: boolean) => (e?: FormEvent) => {
    e?.preventDefault();
    if (!v.titleAr.trim() || !v.titleEn.trim()) return setLocalError(t("titlesRequired"));
    if (new Date(v.endsAt) <= new Date(v.startsAt)) return setLocalError(t("datesInvalid"));
    let value: number | undefined;
    if (v.type === "PERCENT") {
      const pct = Number(v.value);
      if (!(pct > 0 && pct <= 100)) return setLocalError(t("percentRange"));
      value = percentToBps(pct);
    } else if (v.type === "FIXED") {
      const p = parsePounds(v.value);
      if (!p || p <= 0) return setLocalError(t("amountInvalid"));
      value = p;
    }
    if (v.code && !/^[A-Za-z0-9]{3,20}$/.test(v.code)) return setLocalError(t("codeInvalid"));
    const share = Number(v.platformSharePct);
    if (admin && !(share >= 0 && share <= 100)) return setLocalError(t("shareInvalid"));
    if (admin && !v.storeId && share !== 100) return setLocalError(t("platformMustPay"));
    setLocalError(undefined);
    onSubmit({
      ...(admin ? { storeId: v.storeId || null, platformSharePct: share } : {}),
      code: v.code ? v.code.toUpperCase() : null,
      type: v.type,
      ...(value !== undefined ? { value } : {}),
      maxDiscount: v.type === "PERCENT" ? parsePounds(v.maxDiscount) || null : null,
      minOrderAmount: parsePounds(v.minOrder) ?? 0,
      scope: initial?.scope ?? "ALL",
      ...(initial?.productIds ? { productIds: initial.productIds } : {}),
      ...(initial?.categoryIds ? { categoryIds: initial.categoryIds } : {}),
      firstOrderOnly: v.firstOrderOnly,
      isPublic: !!v.code && v.isPublic,
      titleAr: v.titleAr.trim(),
      titleEn: v.titleEn.trim(),
      startsAt: v.startsAt,
      endsAt: v.endsAt,
      draft,
    });
  };

  return (
    <form className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" onSubmit={submit(false)} aria-label={t("form")}>
      <Input label={t("titleAr")} value={v.titleAr} onChange={set("titleAr")} />
      <Input label={t("titleEn")} dir="ltr" value={v.titleEn} onChange={set("titleEn")} />
      {admin && (
        <Select label={t("store")} value={v.storeId} onChange={set("storeId")}>
          <option value="">{t("allStores")}</option>
          {(stores ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      )}
      <Input label={t("code")} dir="ltr" placeholder={t("codeHint")} value={v.code} onChange={set("code")} />
      <Select label={t("type")} value={v.type} onChange={set("type")}>
        {types.map((x) => <option key={x} value={x}>{t(`types.${x}`)}</option>)}
      </Select>
      {(v.type === "PERCENT" || v.type === "FIXED") && (
        <Input label={v.type === "PERCENT" ? t("valuePct") : t("valueEgp")} inputMode="decimal" value={v.value} onChange={set("value")} />
      )}
      {v.type === "PERCENT" && <Input label={t("maxDiscount")} inputMode="decimal" value={v.maxDiscount} onChange={set("maxDiscount")} />}
      <Input label={t("minOrder")} inputMode="decimal" value={v.minOrder} onChange={set("minOrder")} />
      {admin && <Input label={t("platformShare")} inputMode="numeric" value={v.platformSharePct} onChange={set("platformSharePct")} />}
      <Input type="datetime-local" label={t("startsAt")} value={toLocalInput(v.startsAt)} onChange={(e) => e.target.value && setV((s) => ({ ...s, startsAt: fromLocalInput(e.target.value) }))} />
      <Input type="datetime-local" label={t("endsAt")} value={toLocalInput(v.endsAt)} onChange={(e) => e.target.value && setV((s) => ({ ...s, endsAt: fromLocalInput(e.target.value) }))} />
      <label className="flex min-h-touch items-center gap-2 text-label">
        <input type="checkbox" className="size-5" checked={v.firstOrderOnly} onChange={(e) => setV((s) => ({ ...s, firstOrderOnly: e.target.checked }))} />
        {t("firstOrderOnly")}
      </label>
      {v.code && (
        <label className="flex min-h-touch items-center gap-2 text-label">
          <input type="checkbox" className="size-5" checked={v.isPublic} onChange={(e) => setV((s) => ({ ...s, isPublic: e.target.checked }))} />
          {t("isPublic")}
        </label>
      )}
      {!admin && <p className="text-caption text-muted sm:col-span-2 xl:col-span-4">{t("merchantPays")}</p>}
      {initial?.scope && initial.scope !== "ALL" && <p className="text-caption text-muted sm:col-span-2 xl:col-span-4">{t("scopeKept")}</p>}
      {(localError || error) && <p role="alert" className="text-label text-danger sm:col-span-2 xl:col-span-4">{localError ?? error}</p>}
      <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-4">
        <Button type="submit" variant="primary" disabled={pending}>{admin ? t("publish") : t("submitReview")}</Button>
        {admin && <Button variant="outline" disabled={pending} onClick={() => submit(true)()}>{t("saveDraft")}</Button>}
        {extraActions}
      </div>
    </form>
  );
}
