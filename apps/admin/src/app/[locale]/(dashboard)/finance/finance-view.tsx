"use client";

import { ApiError, unwrap, type AdminDriversPage } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, ErrorState, Input, PageHeader, Segmented, Select, StatCard } from "@masafa/ui";
import { PeriodFilter } from "@/components/period-filter";
import { Link } from "@/i18n/navigation";
import { adminMocks } from "@/lib/mocks";
import { ExportButton } from "../reports/export-button";
import type { Settlement } from "./settlements";
import type { ServiceKpi } from "@masafa/api";
import { formatMoney, parsePounds, thisMonth } from "@masafa/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { driverMocks } from "../drivers/mock-drivers";
import { DEBT_LIMIT, financeMocks } from "./mock-finance";
import { Payouts } from "./payouts";
import { Settlements } from "./settlements";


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
          <Button type="submit" variant="primary" disabled={remit.isPending}>{t("admin.finance.record")}</Button>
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

type Tab = "stores" | "drivers" | "refunds" | "cash";
interface Dash { orders: ServiceKpi; rides: ServiceKpi; parcels: ServiceKpi }
const SERVICES = ["orders", "rides", "parcels"] as const;

/** مجموع أول 100 صف من تسويات الفترة (يكفي للمؤشرات). */
function useSettlementTotals(ownerType: "DRIVER" | "STORE", range: { from: string; to: string }) {
  const { api, mock } = useApi();
  return useQuery({
    queryKey: ["admin", "settlements", ownerType, range, "totals", mock],
    queryFn: async (): Promise<Settlement[]> =>
      mock
        ? (await financeMocks.settlements(ownerType)).items
        : (unwrap(await api.GET("/admin/settlements", { params: { query: { ownerType, ...range, limit: 100 } } })) as unknown as { items: Settlement[] }).items,
  });
}

/** التصميم A10: الفترة والتصدير، 4 مؤشرات، وتبويبات تسويات التجار / سحوبات المناديب / الاستردادات / نقدية المناديب. */
export function FinanceView() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [range, setRange] = useState(() => thisMonth());
  const [tab, setTab] = useState<Tab>("stores");
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  const dash = useQuery({
    queryKey: ["admin", "dashboard", range, mock],
    queryFn: async (): Promise<Dash> => (mock ? adminMocks.dashboard(range.from, range.to) : (unwrap(await api.GET("/admin/dashboard", { params: { query: range } })) as Dash)),
  });
  const stores = useSettlementTotals("STORE", range);
  const drivers = useSettlementTotals("DRIVER", range);
  const sum = (k: keyof ServiceKpi) => (dash.data ? SERVICES.reduce((a, s) => a + (Number(dash.data![s][k]) || 0), 0) : null);
  const money = (v: number | null | undefined) => (v == null ? "…" : formatMoney(v, locale));
  const storeDue = stores.data?.reduce((a, s) => a + s.balanceNow, 0);
  const cash = drivers.data?.reduce((a, s) => a + (s.cashDebtNow ?? 0), 0);
  const over = drivers.data?.filter((s) => (s.cashDebtNow ?? 0) > DEBT_LIMIT).length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("admin.nav.finance")}
        actions={
          <>
            <PeriodFilter value={range} onChange={setRange} />
            <ExportButton report="SETTLEMENTS" range={range} />
          </>
        }
      />
      <div className="ms-stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("admin.finance.kpiPayments")} value={money(sum("gmv"))} hint={t("admin.finance.kpiPaymentsHint")} />
        <StatCard label={t("admin.finance.kpiCommission")} value={money(sum("platformRevenue") || sum("commission"))} />
        <StatCard label={t("admin.finance.kpiStoresDue")} value={money(storeDue)} hint={t("admin.finance.kpiStoresDueHint")} />
        <StatCard label={t("admin.finance.kpiCash")} value={money(cash)} hint={over != null ? t("admin.finance.kpiCashHint", { n: nf.format(over) }) : undefined} />
      </div>
      <Segmented
        className="w-fit"
        label={t("admin.finance.tabs")}
        value={tab}
        onChange={setTab}
        options={(["stores", "drivers", "refunds", "cash"] as const).map((v) => ({ value: v, label: t(`admin.finance.tab.${v}`) }))}
      />
      {tab === "stores" && (
        <>
          <Payouts ownerType="STORE" />
          <Settlements ownerType="STORE" range={range} />
        </>
      )}
      {tab === "drivers" && <Payouts ownerType="DRIVER" />}
      {tab === "refunds" && (
        <Card className="flex flex-col items-start gap-2">
          <CardTitle>{t("admin.finance.tab.refunds")}</CardTitle>
          <p className="text-label text-muted">{t("admin.finance.refundsHint")}</p>
          <Link href="/orders" className="text-[13px] font-bold text-link hover:underline">{t("admin.finance.goOrders")}</Link>
        </Card>
      )}
      {tab === "cash" && (
        <>
          <CashRemittance />
          <Settlements ownerType="DRIVER" range={range} />
        </>
      )}
    </div>
  );
}
