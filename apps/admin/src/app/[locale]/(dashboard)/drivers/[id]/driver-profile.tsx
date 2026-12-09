"use client";

import { unwrap, type AdminDriverDetail, type CursorPage, type DriverReport } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, ErrorState, LoadingState, PageHeader, Segmented, StatCard } from "@masafa/ui";
import { formatMoney, thisMonth } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import { Banknote, MessageSquare, Star, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { AccountLog, Avatar, Crumbs, JobsTable, TicketsTable, useProfileJobs } from "@/components/profile-bits";
import { Link } from "@/i18n/navigation";
import { adminMocks } from "@/lib/mocks";
import { DEBT_LIMIT, financeMocks } from "../../finance/mock-finance";
import type { Settlement } from "../../finance/settlements";
import { ReviewPanel } from "../drivers-view";
import { driverMocks } from "../mock-drivers";

type Tab = "jobs" | "tickets" | "log";
const TONE = { UNDER_REVIEW: "warning", PENDING_DOCUMENTS: "warning", APPROVED: "success", REJECTED: "danger", SUSPENDED: "danger" } as const;
const SOON_DAYS = 30;

/** التصميم A21: ملف المندوب (البطاقة، المديونية النقدية، المستندات، مؤشرات الشهر، الرحلات والشكاوى) مع المراسلة والتسوية والإيقاف. */
export function DriverProfile({ id }: { id: string }) {
  const t = useTranslations();
  const p = useTranslations("admin.driverProfile");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [tab, setTab] = useState<Tab>("jobs");
  const [review, setReview] = useState(false);
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { maximumFractionDigits: 1 });
  const month = thisMonth();
  const q = useQuery({
    queryKey: ["admin", "driver", id, mock],
    queryFn: async (): Promise<AdminDriverDetail> => (mock ? driverMocks.get(id) : (unwrap(await api.GET("/admin/drivers/{id}", { params: { path: { id } } })) as unknown as AdminDriverDetail)),
  });
  const report = useQuery({
    queryKey: ["admin", "driver-report", id, month, mock],
    queryFn: async (): Promise<DriverReport | null> => {
      const r = mock ? await adminMocks.drivers() : (unwrap(await api.GET("/admin/reports/drivers", { params: { query: { ...month, limit: 100 } } })) as unknown as CursorPage<DriverReport>);
      return r.items.find((x) => x.driverId === id) ?? (mock ? r.items[0] ?? null : null);
    },
  });
  const cash = useQuery({
    queryKey: ["admin", "driver-cash", id, month, mock],
    queryFn: async (): Promise<Settlement | null> => {
      const r = mock ? await financeMocks.settlements("DRIVER") : (unwrap(await api.GET("/admin/settlements", { params: { query: { ownerType: "DRIVER", ...month, limit: 100 } } })) as unknown as { items: Settlement[] });
      return r.items.find((x) => x.ownerId === id) ?? null;
    },
  });
  const jobs = useProfileJobs({ driverId: id });
  const v = useTranslationsSafe();

  if (q.isPending) return <Card><LoadingState rows={6} columns={3} /></Card>;
  if (q.isError) return <Card><ErrorState onRetry={() => q.refetch()} error={q.error} /></Card>;
  const d = q.data;
  const name = d.fullName ?? d.phone;
  const r = report.data;
  const money = (v: number) => formatMoney(v, locale);
  const earnings = r ? (r as DriverReport & { earnings?: number }).earnings ?? r.deliveryFees ?? null : null;
  const cancelRate = r?.trips ? Math.round(((r.cancelledByDriver ?? 0) / (r.trips + (r.cancelledByDriver ?? 0))) * 100) : null;
  const debt = cash.data?.cashDebtNow ?? 0;
  const limit = d.cashDebtLimit ?? DEBT_LIMIT;
  const pct = Math.min(100, Math.round((debt / limit) * 100));
  const daysLeft = (iso?: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000) : null);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={name}
        subtitle={<Crumbs parent={t("admin.nav.drivers")} href="/drivers" current={name} />}
        actions={
          <>
            <a href={`tel:${d.phone}`} className="ms-glass inline-flex min-h-9 items-center gap-2 rounded-full px-5 text-[14px] font-semibold"><MessageSquare className="size-[18px]" aria-hidden />{p("message")}</a>
            <Link href="/finance?tab=cash" className="ms-glass inline-flex min-h-9 items-center gap-2 rounded-full px-5 text-[14px] font-semibold"><Banknote className="size-[18px]" aria-hidden />{p("settle")}</Link>
            <Button variant="danger" onClick={() => setReview((x) => !x)} aria-expanded={review}><X className="size-[18px]" aria-hidden />{d.status === "UNDER_REVIEW" ? t("admin.drivers.reviewDocs") : p("suspend")}</Button>
          </>
        }
      />
      {review && <ReviewPanel d={d} onClose={() => { setReview(false); void q.refetch(); }} />}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card className="flex flex-col items-center gap-2 text-center">
            <Avatar name={name} />
            <span className="text-[20px] font-bold">{name}</span>
            <span className="flex items-center gap-1 text-[13px] text-muted">
              {d.rating > 0 && <><Star className="size-3.5 fill-[var(--ms-mint-500)] text-[var(--ms-mint-500)]" aria-hidden />{nf.format(d.rating)}</>}
              {r && <> · {p("trips", { n: nf.format(r.trips ?? 0) })}</>}
            </span>
            <Badge tone={TONE[d.status as keyof typeof TONE] ?? "neutral"}>{t(`admin.drivers.status.${d.status}`)}</Badge>
            <dl className="mt-2 grid w-full grid-cols-[1fr_auto] gap-y-2 text-start text-[14px]">
              <dt className="text-muted">{p("vehicle")}</dt>
              <dd>{d.vehicle ? [d.vehicle.type ? v(d.vehicle.type) : null, d.vehicle.plateNumber].filter(Boolean).join(" · ") : "—"}</dd>
              <dt className="text-muted">{p("services")}</dt>
              <dd>{d.serviceTypes.length ? d.serviceTypes.map((s) => t(`admin.driverProfile.service.${s}`)).join("، ") : "—"}</dd>
              <dt className="text-muted">{p("phone")}</dt><dd dir="ltr">{d.phone}</dd>
            </dl>
          </Card>
          <Card className="flex flex-col gap-3" role="region" aria-label={p("debt")}>
            <div className="flex items-center justify-between">
              <CardTitle>{p("debt")}</CardTitle>
              {cash.data && <Badge tone={pct >= 90 ? "danger" : pct >= 60 ? "warning" : "success"}>{p("ofLimit", { pct: nf.format(pct) })}</Badge>}
            </div>
            <p className="text-[28px] font-bold tabular-nums">{cash.isPending ? "…" : money(debt)} <span className="text-[14px] font-semibold text-muted">/ {money(limit)}</span></p>
            <div className="h-2.5 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={p("debt")}>
              <div className={`h-full rounded-full ${pct >= 90 ? "bg-[#DC2626]" : "bg-[#C2410C]"}`} style={{ width: `${pct}%` }} />
            </div>
            <p className="text-caption text-muted">{p("debtHint", { limit: money(limit) })}</p>
          </Card>
          <Card className="flex flex-col gap-1" role="region" aria-label={t("admin.drivers.documents")}>
            <CardTitle>{t("admin.drivers.documents")}</CardTitle>
            {d.documents.length === 0 && <p className="py-2 text-label text-muted">{t("admin.drivers.missing")}: {d.missingDocuments.map((m) => t(`admin.drivers.docType.${m}`)).join("، ")}</p>}
            {d.documents.map((doc) => {
              const left = daysLeft(doc.expiresOn);
              const soon = left != null && left <= SOON_DAYS;
              return (
                <div key={doc.id} className="flex items-center justify-between border-b border-black/5 py-2.5 text-[14px] last:border-0">
                  <span>{t(`admin.drivers.docType.${doc.type}`)}</span>
                  {doc.status === "APPROVED" && soon ? (
                    <Badge tone="warning">{left! < 0 ? p("expired") : p("expiresIn", { n: nf.format(left!) })}</Badge>
                  ) : (
                    <Badge tone={doc.status === "APPROVED" ? "success" : doc.status === "REJECTED" ? "danger" : "warning"}>{doc.status === "APPROVED" ? p("valid") : t(`admin.drivers.docStatus.${doc.status}`)}</Badge>
                  )}
                </div>
              );
            })}
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <div className="ms-stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label={p("monthEarnings")} value={earnings != null ? money(earnings) : report.isPending ? "…" : "—"} />
            <StatCard label={p("monthTrips")} value={r ? nf.format(r.trips ?? 0) : report.isPending ? "…" : "—"} hint={r ? p("split", { o: nf.format(r.orders ?? 0), r: nf.format(r.rides ?? 0), p: nf.format(r.parcels ?? 0) }) : undefined} />
            <StatCard label={p("cancelRate")} value={cancelRate != null ? `${nf.format(cancelRate)}٪` : report.isPending ? "…" : "—"} />
            <StatCard label={p("cash")} value={r ? money(r.cashCollected ?? 0) : report.isPending ? "…" : "—"} hint={p("thisMonth")} />
          </div>
          <Segmented
            className="w-fit"
            label={p("tabs")}
            value={tab}
            onChange={setTab}
            options={(["jobs", "tickets", "log"] as const).map((x) => ({ value: x, label: p(`tab.${x}`) }))}
          />
          {tab === "jobs" ? <JobsTable jobs={jobs.data ?? []} loading={jobs.isPending} error={jobs.isError && jobs.error} onRetry={() => jobs.refetch()} /> : tab === "tickets" ? <TicketsTable accountId={id} /> : <AccountLog target={id} />}
        </div>
      </div>
    </div>
  );
}

function useTranslationsSafe() {
  const v = useTranslations("vehicle");
  return (type: string) => (["MOTORCYCLE", "ECONOMY_CAR", "PREMIUM_CAR"].includes(type) ? v(type) : type);
}
