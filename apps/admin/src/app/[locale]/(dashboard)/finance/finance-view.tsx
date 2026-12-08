"use client";

import { ApiError, unwrap, type AdminDriversPage } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, ErrorState, Input, LoadingState, Select } from "@masafa/ui";
import { bpsToPercent, formatMoney, parsePounds, percentToBps } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { driverMocks } from "../drivers/mock-drivers";
import { financeMocks } from "./mock-finance";
import { Payouts } from "./payouts";
import { Settlements } from "./settlements";

const MAX_BPS = 5000;

/** نسبة المنصة من رسوم التوصيل (تسري على ما يُسلَّم بعد التغيير). */
export function DeliveryCommission() {
  const t = useTranslations();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();

  const q = useQuery({
    queryKey: ["admin", "finance", "delivery-commission", mock],
    queryFn: async () =>
      mock ? financeMocks.getCommission() : unwrap(await api.GET("/admin/wallets/settings/delivery-commission")),
  });
  const current = q.data?.deliveryCommissionBps;
  useEffect(() => {
    if (current != null) setValue(String(bpsToPercent(current)));
  }, [current]);

  const save = useMutation({
    mutationFn: async (bps: number) =>
      mock ? financeMocks.setCommission(bps) : unwrap(await api.PUT("/admin/wallets/settings/delivery-commission", { body: { bps } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "finance", "delivery-commission"] }),
    onError: (e) => setError(e instanceof ApiError && e.status === 403 ? t("admin.finance.forbidden") : t("common.error")),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const pct = Number(value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace("٫", "."));
    if (!(pct >= 0 && pct <= bpsToPercent(MAX_BPS))) return setError(t("admin.finance.commissionRange"));
    setError(undefined);
    save.mutate(percentToBps(pct));
  };

  return (
    <Card className="flex flex-col gap-3">
      <CardTitle>{t("admin.finance.deliveryCommission")}</CardTitle>
      <p className="text-label text-muted">{t("admin.finance.deliveryCommissionHint")}</p>
      {q.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : q.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => q.refetch()} error={q.error} />
      ) : (
        <form className="flex flex-wrap items-end gap-3" onSubmit={submit} aria-label={t("admin.finance.deliveryCommission")}>
          <div className="w-40">
            <Input label={`${t("admin.finance.percent")} (${t("common.percent")})`} inputMode="decimal" dir="ltr" value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <Button type="submit" disabled={save.isPending}>{t("common.save")}</Button>
          {error && <span role="alert" className="text-label text-danger">{error}</span>}
          {save.isSuccess && !error && <span role="status" className="text-label text-success">{t("common.saved")}</span>}
        </form>
      )}
    </Card>
  );
}

type Position = { earnings: number; cashDebt: number; net: number; limit: number; exceeded: boolean };

/** تسجيل توريد نقدية من مندوب، يخفض مديونيته النقدية. */
function CashRemittance() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [driverId, setDriverId] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string>();

  const drivers = useQuery({
    queryKey: ["admin", "drivers", "APPROVED", "picker", mock],
    queryFn: async (): Promise<AdminDriversPage> =>
      mock
        ? driverMocks.list("APPROVED")
        : (unwrap(await api.GET("/admin/drivers", { params: { query: { status: "APPROVED", limit: 100 } } })) as unknown as AdminDriversPage),
  });

  const remit = useMutation({
    mutationFn: async (v: { driverId: string; amount: number; reference?: string }): Promise<Position> =>
      mock
        ? financeMocks.remit(v.driverId, v.amount)
        : (unwrap(
            await api.POST("/admin/wallets/drivers/{driverId}/cash-remittance", {
              params: { path: { driverId: v.driverId }, header: { "Idempotency-Key": crypto.randomUUID() } },
              body: { amount: v.amount, ...(v.reference ? { reference: v.reference } : {}) },
            }),
          ) as unknown as Position),
    onError: () => setError(t("common.error")),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const piasters = parsePounds(amount);
    if (!driverId) return setError(t("admin.finance.pickDriver"));
    if (!piasters || piasters <= 0) return setError(t("admin.finance.invalidAmount"));
    setError(undefined);
    remit.mutate({ driverId, amount: piasters, reference: reference.trim() || undefined });
  };

  const p = remit.data;
  return (
    <Card className="flex flex-col gap-3">
      <CardTitle>{t("admin.finance.cashRemittance")}</CardTitle>
      <p className="text-label text-muted">{t("admin.finance.cashRemittanceHint")}</p>
      {drivers.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => drivers.refetch()} error={drivers.error} />
      ) : (
        <form className="grid grid-cols-1 items-end gap-3 md:grid-cols-[1fr_10rem_12rem_auto]" onSubmit={submit} aria-label={t("admin.finance.cashRemittance")}>
          <Select label={t("admin.finance.driver")} value={driverId} disabled={drivers.isPending} onChange={(e) => setDriverId(e.target.value)}>
            <option value="">{drivers.isPending ? t("common.loading") : "—"}</option>
            {drivers.data?.items.map((d) => (
              <option key={d.id} value={d.id}>{`${d.fullName ?? "—"} (${d.phone})`}</option>
            ))}
          </Select>
          <Input label={`${t("admin.finance.amount")} (${t("common.egp")})`} inputMode="decimal" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Input label={t("admin.finance.reference")} value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} />
          <Button type="submit" variant="brand" disabled={remit.isPending}>{t("admin.finance.record")}</Button>
        </form>
      )}
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
      {p && !error && (
        <dl className="grid grid-cols-2 gap-3 rounded-md border border-border p-3 md:grid-cols-4" aria-label={t("admin.finance.position")}>
          {([["earnings", p.earnings], ["cashDebt", p.cashDebt], ["net", p.net], ["limit", p.limit]] as const).map(([k, v]) => (
            <div key={k} className="flex flex-col gap-1">
              <dt className="text-caption text-muted">{t(`admin.finance.${k}`)}</dt>
              <dd className="font-semibold tabular-nums">{formatMoney(v, locale)}</dd>
            </div>
          ))}
          <div className="col-span-full">
            <Badge tone={p.exceeded ? "danger" : "success"}>{t(p.exceeded ? "admin.finance.exceeded" : "admin.finance.withinLimit")}</Badge>
          </div>
        </dl>
      )}
    </Card>
  );
}

export function FinanceView() {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("admin.nav.finance")}</h1>
      <DeliveryCommission />
      <CashRemittance />
      <Payouts />
      <Settlements />
    </div>
  );
}
