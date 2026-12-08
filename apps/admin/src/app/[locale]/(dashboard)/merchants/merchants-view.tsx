"use client";

import { ApiError, unwrap, type StoreInput } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, Input, Select } from "@masafa/ui";
import { normalizeEgyptPhone, percentToBps } from "@masafa/utils";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

const TYPES = ["RESTAURANT", "GROCERY", "PHARMACY", "CAFE", "OTHER"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function NewStore() {
  const t = useTranslations();
  const { api, mock } = useApi();
  const [v, setV] = useState({ ownerPhone: "", nameAr: "", nameEn: "", type: "RESTAURANT", phone: "", lat: "", lng: "", addressText: "", commission: "15" });
  const [error, setError] = useState<string>();
  const [createdId, setCreatedId] = useState<string>();
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));

  const create = useMutation({
    mutationFn: async (body: StoreInput) =>
      mock ? { id: "00000000-0000-4000-8000-0000000000aa" } : ((unwrap(await api.POST("/admin/stores", { body })) ?? {}) as { id?: string }),
    onSuccess: (r) => setCreatedId((r as { id?: string }).id ?? "✓"),
    onError: (e) => setError(e instanceof ApiError && e.status === 400 ? (e.body?.message ?? t("admin.merchants.outsideZones")) : t("common.error")),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const owner = normalizeEgyptPhone(v.ownerPhone);
    const lat = Number(v.lat);
    const lng = Number(v.lng);
    const commission = Number(v.commission);
    if (!owner) return setError(t("auth.invalidPhone"));
    if (!v.nameAr.trim() || !v.nameEn.trim() || !v.phone.trim() || !v.addressText.trim()) return setError(t("common.error"));
    if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) || !v.lat || !v.lng) return setError(t("common.error"));
    if (!(commission >= 0 && commission <= 100)) return setError(t("common.error"));
    setError(undefined);
    setCreatedId(undefined);
    create.mutate({
      ownerPhone: owner,
      nameAr: v.nameAr.trim(),
      nameEn: v.nameEn.trim(),
      type: v.type,
      phone: v.phone.trim(),
      location: { lat, lng },
      addressText: v.addressText.trim(),
      commissionBps: percentToBps(commission),
    });
  };

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div>
          <CardTitle>{t("admin.merchants.newStore")}</CardTitle>
          <p className="text-label text-muted">{t("admin.merchants.newStoreHint")}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Input label={t("admin.merchants.ownerPhone")} type="tel" dir="ltr" placeholder="01012345678" value={v.ownerPhone} onChange={set("ownerPhone")} />
          <Select label={t("admin.merchants.type")} value={v.type} onChange={set("type")}>
            {TYPES.map((x) => <option key={x} value={x}>{t(`admin.merchants.types.${x}`)}</option>)}
          </Select>
          <Input label={t("admin.merchants.nameAr")} value={v.nameAr} onChange={set("nameAr")} />
          <Input label={t("admin.merchants.nameEn")} dir="ltr" value={v.nameEn} onChange={set("nameEn")} />
          <Input label={t("admin.merchants.phone")} type="tel" dir="ltr" value={v.phone} onChange={set("phone")} />
          <Input label={`${t("admin.merchants.commission")} (${t("common.percent")})`} inputMode="decimal" dir="ltr" value={v.commission} onChange={set("commission")} />
          <Input label={t("admin.merchants.lat")} inputMode="decimal" dir="ltr" placeholder="30.0074" value={v.lat} onChange={set("lat")} />
          <Input label={t("admin.merchants.lng")} inputMode="decimal" dir="ltr" placeholder="31.4913" value={v.lng} onChange={set("lng")} />
          <div className="md:col-span-2">
            <Input label={t("admin.merchants.address")} value={v.addressText} onChange={set("addressText")} />
          </div>
        </div>
        {error && <p role="alert" className="text-label text-danger">{error}</p>}
        {createdId && (
          <p role="status" className="text-label text-success">
            {t("admin.merchants.created")} · {t("admin.merchants.storeId")}: <span dir="ltr" className="font-mono">{createdId}</span>
          </p>
        )}
        <div>
          <Button type="submit" variant="brand" disabled={create.isPending}>{t("common.add")}</Button>
        </div>
      </form>
    </Card>
  );
}

function Commission() {
  const t = useTranslations();
  const { api, mock } = useApi();
  const [storeId, setStoreId] = useState("");
  const [commission, setCommission] = useState("");
  const [error, setError] = useState<string>();
  const save = useMutation({
    mutationFn: async (v: { storeId: string; commissionBps: number }) =>
      mock ? v : unwrap(await api.PUT("/admin/stores/{storeId}/commission", { params: { path: { storeId: v.storeId } }, body: { commissionBps: v.commissionBps } })),
    onError: () => setError(t("common.error")),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const pct = Number(commission);
    if (!UUID.test(storeId.trim()) || !(pct >= 0 && pct <= 100) || commission === "") return setError(t("common.error"));
    setError(undefined);
    save.mutate({ storeId: storeId.trim(), commissionBps: percentToBps(pct) });
  };
  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div>
          <CardTitle>{t("admin.merchants.commissionTitle")}</CardTitle>
          <p className="text-label text-muted">{t("admin.merchants.commissionHint")}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Input label={t("admin.merchants.storeId")} dir="ltr" className="font-mono" value={storeId} onChange={(e) => setStoreId(e.target.value)} />
          <Input label={`${t("admin.merchants.commission")} (${t("common.percent")})`} inputMode="decimal" dir="ltr" value={commission} onChange={(e) => setCommission(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-label text-danger">{error}</p>}
        {save.isSuccess && <p role="status" className="text-label text-success">{t("common.saved")}</p>}
        <div>
          <Button type="submit" disabled={save.isPending}>{t("common.save")}</Button>
        </div>
      </form>
    </Card>
  );
}

export function MerchantsView() {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("admin.nav.merchants")}</h1>
      <NewStore />
      <Commission />
    </div>
  );
}
