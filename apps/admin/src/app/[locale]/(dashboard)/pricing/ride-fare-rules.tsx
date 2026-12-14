"use client";

import { unwrap, type FareRule, type FareRuleInput, type VehicleType, type ZoneSummary } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, EmptyState, ErrorState, Input, LoadingState, Select } from "@masafa/ui";
import { Bike, Car, CarFront } from "lucide-react";
import { bpsToPercent, formatMoney, parsePounds, percentToBps, fmtDate } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { adminMocks } from "@/lib/mocks";

const VEHICLES: VehicleType[] = ["ECONOMY_CAR", "PREMIUM_CAR", "MOTORCYCLE"];
const VEHICLE_ICON = { ECONOMY_CAR: Car, PREMIUM_CAR: CarFront, MOTORCYCLE: Bike } as const;
const MONEY_FIELDS = ["baseFare", "perKm", "perMinute", "minimumFare", "bookingFee", "cancellationFee"] as const;
type MoneyField = (typeof MONEY_FIELDS)[number];

const nowLocal = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};

export function RideFareRules() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const qc = useQueryClient();

  const zones = useQuery({
    queryKey: ["admin", "zones", mock],
    queryFn: async (): Promise<ZoneSummary[]> => (mock ? adminMocks.zones() : (unwrap(await api.GET("/admin/zones")) as unknown as ZoneSummary[])),
  });
  const rules = useQuery({
    queryKey: ["admin", "fare-rules", mock],
    queryFn: async (): Promise<FareRule[]> => (mock ? adminMocks.fareRules() : (unwrap(await api.GET("/admin/fare-rules")) as unknown as FareRule[])),
  });

  const [form, setForm] = useState<Record<MoneyField | "commission" | "surge", string>>({
    baseFare: "", perKm: "", perMinute: "", minimumFare: "", bookingFee: "0", cancellationFee: "0", commission: "15", surge: "1",
  });
  const [zoneId, setZoneId] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("ECONOMY_CAR");
  const [validFrom, setValidFrom] = useState(nowLocal);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [showForm, setShowForm] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const toPounds = (p: number) => String(p / 100);
  /** القواعد لا تُعدَّل: «تعديل» يملأ النموذج بقيمها لإضافة قاعدة جديدة تُنهي القديمة. */
  const editFrom = (r: FareRule) => {
    setZoneId(r.zoneId);
    setVehicleType(r.vehicleType);
    setForm({
      baseFare: toPounds(r.baseFare), perKm: toPounds(r.perKm), perMinute: toPounds(r.perMinute), minimumFare: toPounds(r.minimumFare),
      bookingFee: toPounds(r.bookingFee), cancellationFee: toPounds(r.cancellationFee), commission: String(bpsToPercent(r.commissionBps)), surge: String(r.surgeMultiplierBps / 10000),
    });
    setValidFrom(nowLocal());
    setShowForm(true);
    requestAnimationFrame(() => document.getElementById("fare-form")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };

  const add = useMutation({
    mutationFn: async (input: FareRuleInput) => (mock ? adminMocks.addFareRule(input) : unwrap(await api.POST("/admin/fare-rules", { body: input }))),
    onSuccess: () => {
      setShowForm(false);
      return qc.invalidateQueries({ queryKey: ["admin", "fare-rules"] });
    },
  });

  const zoneName = (id: string) => {
    const z = zones.data?.find((x) => x.id === id);
    return z ? (locale === "ar" ? z.nameAr : z.nameEn) : id.slice(0, 8);
  };
  const money = (v: number) => formatMoney(v, locale);
  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium", timeStyle: "short" });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const values = {} as Record<MoneyField, number>;
    for (const f of MONEY_FIELDS) {
      const v = parsePounds(form[f]);
      if (v === null || v < 0) errs[f] = t("common.error");
      else values[f] = v;
    }
    const commission = Number(form.commission);
    const surge = Number(form.surge);
    if (!(commission >= 0 && commission <= 100)) errs.commission = t("common.error");
    if (!(surge >= 1 && surge <= 5)) errs.surge = t("common.error");
    const zone = zoneId || zones.data?.[0]?.id;
    if (!zone) errs.zone = t("admin.pricing.noZones");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    add.mutate({
      ...values,
      vehicleType,
      zoneId: zone!,
      commissionBps: percentToBps(commission),
      surgeMultiplierBps: Math.round(surge * 10000),
      validFrom: new Date(validFrom).toISOString(),
    });
  };

  return (
    <section className="flex flex-col gap-4" aria-labelledby="rides-pricing">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="rides-pricing" className="text-h2 font-bold">{t("admin.pricing.fareTable")}</h2>
          <p className="text-label text-muted">{t("admin.pricing.ridesHint")}</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setShowHistory((v) => !v)}>{t(showHistory ? "admin.pricing.hideHistory" : "admin.pricing.showHistory")}</Button>
          {!showForm && <Button size="sm" onClick={() => setShowForm(true)}>{t("admin.pricing.newRule")}</Button>}
        </div>
      </div>

      {rules.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : rules.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => rules.refetch()} error={rules.error} />
      ) : rules.data.length === 0 ? (
        <Card><EmptyState title={t("common.empty")} /></Card>
      ) : (
        <Card className="overflow-x-auto p-2">
          <table className="ms-zebra w-full text-body" aria-label={t("admin.pricing.fareTable")}>
            <thead className="text-caption text-muted">
              <tr>
                {["vehicle", "zone", "baseFare", "perKm", "perMinute", "minimumFare", "surge", "commission", ...(showHistory ? ["validFrom", "validTo"] : [])].map((h) => (
                  <th key={h} scope="col" className="px-2.5 py-2 text-start font-medium xl:px-3">{t(`admin.pricing.${h}`)}</th>
                ))}
                <th className="px-3 py-2"><span className="sr-only">{t("admin.pricing.actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {rules.data.filter((r) => showHistory || !r.validTo).map((r) => {
                const Icon = VEHICLE_ICON[r.vehicleType as keyof typeof VEHICLE_ICON] ?? Car;
                return (
                  <tr key={r.id} className={r.validTo ? "text-muted" : undefined}>
                    <td className="px-2.5 py-2 xl:px-3 whitespace-nowrap font-semibold"><span className="inline-flex items-center gap-2"><Icon className="size-4" aria-hidden />{t(`vehicle.${r.vehicleType}`)}</span></td>
                    <td className="px-2.5 py-2 xl:px-3 whitespace-nowrap">{zoneName(r.zoneId)}</td>
                    <td className="px-2.5 py-2 xl:px-3 tabular-nums whitespace-nowrap">{money(r.baseFare)}</td>
                    <td className="px-2.5 py-2 xl:px-3 tabular-nums whitespace-nowrap">{money(r.perKm)}</td>
                    <td className="px-2.5 py-2 xl:px-3 tabular-nums whitespace-nowrap">{money(r.perMinute)}</td>
                    <td className="px-2.5 py-2 xl:px-3 tabular-nums whitespace-nowrap">{money(r.minimumFare)}</td>
                    <td className="px-2.5 py-2 xl:px-3 tabular-nums whitespace-nowrap" dir="ltr">×{r.surgeMultiplierBps / 10000}</td>
                    <td className="px-2.5 py-2 xl:px-3 tabular-nums whitespace-nowrap">{bpsToPercent(r.commissionBps)}٪</td>
                    {showHistory && <td className="px-2.5 py-2 xl:px-3 whitespace-nowrap">{fmtDate(dateFmt, r.validFrom)}</td>}
                    {showHistory && <td className="px-2.5 py-2 xl:px-3 whitespace-nowrap">{r.validTo ? fmtDate(dateFmt, r.validTo) : "—"}</td>}
                    <td className="px-2.5 py-2 xl:px-3 text-end">{!r.validTo && <Button size="sm" variant="ghost" aria-label={`${t("admin.pricing.edit")} ${t(`vehicle.${r.vehicleType}`)}`} onClick={() => editFrom(r)}>{t("admin.pricing.edit")}</Button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {showForm && <Card id="fare-form" className="ms-screen-enter">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <CardTitle>{t("admin.pricing.newRule")}</CardTitle>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Select label={t("admin.pricing.zone")} value={zoneId || zones.data?.[0]?.id || ""} onChange={(e) => setZoneId(e.target.value)} disabled={!zones.data?.length}>
              {zones.data?.length ? zones.data.map((z) => <option key={z.id} value={z.id}>{locale === "ar" ? z.nameAr : z.nameEn}</option>) : <option value="">{t("admin.pricing.noZones")}</option>}
            </Select>
            <Select label={t("admin.pricing.vehicle")} value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleType)}>
              {VEHICLES.map((v) => <option key={v} value={v}>{t(`vehicle.${v}`)}</option>)}
            </Select>
            {MONEY_FIELDS.map((f) => (
              <Input
                key={f}
                label={`${t(`admin.pricing.${f}`)} (${t("common.egp")})`}
                inputMode="decimal"
                dir="ltr"
                value={form[f]}
                error={errors[f]}
                onChange={(e) => setForm((s) => ({ ...s, [f]: e.target.value }))}
              />
            ))}
            <Input label={`${t("admin.pricing.commission")} (${t("common.percent")})`} inputMode="decimal" dir="ltr" value={form.commission} error={errors.commission} onChange={(e) => setForm((s) => ({ ...s, commission: e.target.value }))} />
            <Input label={t("admin.pricing.surge")} inputMode="decimal" dir="ltr" value={form.surge} error={errors.surge} onChange={(e) => setForm((s) => ({ ...s, surge: e.target.value }))} />
            <Input label={t("admin.pricing.validFrom")} type="datetime-local" dir="ltr" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
          </div>
          {errors.zone && <p role="alert" className="text-label text-danger">{errors.zone}</p>}
          {add.isError && <p role="alert" className="text-label text-danger">{t("common.error")}</p>}
    
          <div className="flex gap-2">
            <Button type="submit" disabled={add.isPending}>{t("common.add")}</Button>
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>{t("common.cancel")}</Button>
          </div>
        </form>
      </Card>}
    </section>
  );
}
