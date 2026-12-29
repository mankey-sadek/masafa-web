"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, BarList, Card, CardTitle, DataTable, ErrorState, LoadingState, PageHeader, Segmented, StatCard } from "@masafa/ui";
import { fmtDate, formatNumber, lastDays, orderRef } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { PeriodFilter } from "@/components/period-filter";
import { Link } from "@/i18n/navigation";
import { useNumberFormat, useTableLabels } from "@/lib/labels";
import { AssignDriverAction } from "../orders/assign-driver";
import { dispatchMocks, type DispatchAlert, type DispatchSummary, type OfferReason, type PrepTime } from "./mock-dispatch";
import { Shifts } from "./shifts";

type Tab = "offers" | "prep" | "shifts";
const REASONS: OfferReason[] = ["FAR", "STORE_LATE", "LOW_PAY", "OTHER", "NONE"];

/** توزيع طلبات المحلات: المستني سائق دلوقتي، نتيجة العروض وأسباب الرفض، وقت تحضير كل محل، والمناوبات. */
export function DispatchView({ canEdit }: { canEdit: boolean }) {
  const t = useTranslations("admin.dispatch");
  const [tab, setTab] = useState<Tab>("offers");
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Waiting />
      <Segmented label={t("title")} value={tab} onChange={setTab} options={(["offers", "prep", "shifts"] as const).map((k) => ({ value: k, label: t(`tab.${k}`) }))} />
      {tab === "offers" && <Offers />}
      {tab === "prep" && <PrepTimes />}
      {tab === "shifts" && <Shifts canEdit={canEdit} />}
    </div>
  );
}

function Waiting() {
  const t = useTranslations("admin.dispatch");
  const locale = useLocale();
  const { api, mock } = useApi();
  const time = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "short" });
  // نفس مفتاح جرس التنبيهات: طلب واحد للاتنين.
  const q = useQuery({
    queryKey: ["admin", "alerts", "stalled", mock],
    refetchInterval: 15_000,
    queryFn: async (): Promise<DispatchAlert[]> => (mock ? await dispatchMocks.alerts() : (unwrap(await api.GET("/admin/dispatch/alerts")) as unknown as { items: DispatchAlert[] })).items,
  });
  return (
    <Card role="region" aria-label={t("waiting")} className="flex flex-col gap-3">
      <CardTitle>{t("waiting")}</CardTitle>
      {q.isError ? <ErrorState onRetry={() => q.refetch()} error={q.error} /> : !q.data?.length ? (
        <p className="text-label text-muted">{q.isPending ? "…" : t("noWaiting")}</p>
      ) : (
        <ul className="flex flex-col">
          {q.data.map((a) => (
            <li key={a.jobId} className="flex flex-wrap items-center gap-3 border-b border-border py-2.5 last:border-0">
              {a.number == null ? <span className="font-bold">—</span> : <Link href={`/orders/${a.number}`} className="font-bold text-link underline underline-offset-4" dir="ltr">{orderRef(a.number)}</Link>}
              <span className="flex-1">{a.storeName ?? "—"}</span>
              <span className="text-label text-muted">{t("waitingSince", { time: fmtDate(time, a.waitingSince) })}</span>
              <Badge tone="danger">{t("refusals", { n: formatNumber(a.refusals, locale) })}</Badge>
              {a.jobType === "order" && <AssignDriverAction orderId={a.jobId} />}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Offers() {
  const t = useTranslations("admin.dispatch");
  const locale = useLocale();
  const { num, pct } = useNumberFormat(locale);
  const { api, mock } = useApi();
  const [range, setRange] = useState(() => lastDays(7));
  const q = useQuery({
    queryKey: ["admin", "dispatch", "summary", range, mock],
    queryFn: async (): Promise<DispatchSummary> => (mock ? dispatchMocks.summary() : (unwrap(await api.GET("/admin/dispatch/summary", { params: { query: range } })) as unknown as DispatchSummary)),
  });
  if (q.isPending) return <Card><LoadingState rows={3} columns={4} /></Card>;
  if (q.isError) return <Card><ErrorState onRetry={() => q.refetch()} error={q.error} /></Card>;
  const { outcomes: o, rejectReasons: r, acceptedByMode: m } = q.data;
  const accepted = o.ACCEPTED ?? 0, rejected = o.REJECTED ?? 0, expired = o.EXPIRED ?? 0;
  const answered = accepted + rejected + expired;
  return (
    <div className="flex flex-col gap-5">
      <PeriodFilter week value={range} onChange={setRange} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label={t("accepted")} value={num(accepted)} />
        <StatCard label={t("acceptRate")} value={pct(answered ? accepted / answered : null)} />
        <StatCard label={t("rejected")} value={num(rejected)} />
        <StatCard label={t("expired")} value={num(expired)} />
      </div>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Card role="region" aria-label={t("reasons")} className="flex flex-col gap-3">
          <CardTitle>{t("reasons")}</CardTitle>
          {rejected === 0 ? <p className="text-label text-muted">{t("noRejects")}</p> : (
            <BarList items={REASONS.filter((k) => r[k]).map((k) => ({ label: t(`reason.${k}`), value: r[k]! }))} format={num} />
          )}
        </Card>
        <Card role="region" aria-label={t("how")} className="flex flex-col gap-3">
          <CardTitle>{t("how")}</CardTitle>
          {accepted === 0 ? <p className="text-label text-muted">{t("noAccepted")}</p> : (
            <BarList items={(["BEST", "BROADCAST", "MANUAL"] as const).map((k) => ({ label: t(`mode.${k}`), value: m[k] ?? 0 }))} format={num} />
          )}
        </Card>
      </div>
      <p className="text-caption text-muted">{t("retention", { n: formatNumber(q.data.retentionDays, locale) })}</p>
    </div>
  );
}

function PrepTimes() {
  const t = useTranslations("admin.dispatch");
  const { num } = useNumberFormat(useLocale());
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "dispatch", "prep", mock],
    queryFn: async (): Promise<{ items: PrepTime[] }> => (mock ? dispatchMocks.prepTimes() : (unwrap(await api.GET("/admin/orders/prep-times")) as unknown as { items: PrepTime[] })),
  });
  const columns: ColumnDef<PrepTime>[] = [
    { id: "store", header: t("store"), cell: ({ row }) => <span className="font-semibold">{row.original.storeName ?? row.original.storeId.slice(0, 8)}</span> },
    { id: "avg", header: t("avg"), cell: ({ row }) => t("min", { n: num(row.original.avgMinutes) }) },
    { id: "spread", header: t("spread"), cell: ({ row }) => t("plusMinus", { n: num(row.original.stddevMinutes) }) },
    { id: "samples", header: t("samples"), cell: ({ row }) => num(row.original.samples) },
    {
      id: "policy", header: t("policy"),
      cell: ({ row }) => <Badge tone={row.original.policy === "TIMED" ? "success" : "neutral"}>{row.original.policy === "TIMED" ? t("timed") : row.original.enoughSamples ? t("onSignal") : t("learning")}</Badge>,
    },
  ];
  return (
    <div className="flex flex-col gap-3">
      <p className="text-label text-muted">{t("prepHint")}</p>
      <DataTable columns={columns} data={q.data?.items ?? []} getRowId={(r) => r.storeId} isLoading={q.isPending} error={q.isError && q.error} onRetry={() => q.refetch()} labels={labels} />
    </div>
  );
}
