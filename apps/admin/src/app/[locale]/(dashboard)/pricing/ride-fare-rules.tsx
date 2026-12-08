"use client";

import { unwrap, type FareRule, type FareRuleInput, type VehicleType, type ZoneSummary } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, EmptyState, ErrorState, Input, LoadingState, Select } from "@masafa/ui";
import { bpsToPercent, formatMoney, parsePounds, percentToBps } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { adminMocks } from "@/lib/mocks";

const VEHICLES: VehicleType[] = ["ECONOMY_CAR", "PREMIUM_CAR", "MOTORCYCLE"];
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

  const add = useMutation({
    mutationFn: async (input: FareRuleInput) => (mock ? adminMocks.addFareRule(input) : unwrap(await api.POST("/admin/fare-rules", { body: input }))),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "fare-rules"] }),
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
      <div>
        <h2 id="rides-pricing" className="text-h2 font-bold">{t("admin.pricing.rides")}</h2>
        <p className="text-label text-muted">{t("admin.pricing.ridesHint")}</p>
      </div>

      {rules.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : rules.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => rules.refetch()} error={rules.error} />
      ) : rules.data.length === 0 ? (
        <Card><EmptyState title={t("common.empty")} /></Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-body">
            <thead className="bg-surface-muted text-muted">
              <tr>
                {["zone", "vehicle", "baseFare", "perKm", "perMinute", "minimumFare", "cancellationFee", "commission", "surge", "validFrom", "validTo"].map((h) => (
                  <th key={h} scope="col" className="px-3 py-3 text-start font-medium whitespace-nowrap">{t(`admin.pricing.${h}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rules.data.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-3 py-2 whitespace-nowrap">{zoneName(r.zoneId)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{t(`vehicle.${r.vehicleType}`)}</td>
                  <td className="px-3 py-2 tabular-nums whitespace-nowrap">{money(r.baseFare)}</td>
                  <td className="px-3 py-2 tabular-nums whitespace-nowrap">{money(r.perKm)}</td>
                  <td className="px-3 py-2 tabular-nums whitespace-nowrap">{money(r.perMinute)}</td>
                  <td className="px-3 py-2 tabular-nums whitespace-nowrap">{money(r.minimumFare)}</td>
                  <td className="px-3 py-2 tabular-nums whitespace-nowrap">{money(r.cancellationFee)}</td>
                  <td className="px-3 py-2 tabular-nums whitespace-nowrap">{bpsToPercent(r.commissionBps)}٪</td>
                  <td className="px-3 py-2 tabular-nums whitespace-nowrap" dir="ltr">×{r.surgeMultiplierBps / 10000}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{dateFmt.format(new Date(r.validFrom))}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.validTo ? dateFmt.format(new Date(r.validTo)) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Card>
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
          {add.isSuccess && <p role="status" className="text-label text-success">{t("common.saved")}</p>}
          <div>
            <Button type="submit" disabled={add.isPending}>{t("common.add")}</Button>
          </div>
        </form>
      </Card>
    </section>
  );
}
