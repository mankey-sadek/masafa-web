"use client";

import { fmtDate } from "@masafa/utils";
import { ApiError, unwrap, type AdminDriver, type AdminDriverDetail, type AdminDriverDocument, type AdminDriversPage, type DriverApp, type DriverStatus } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, DataTable, ErrorState, FilterPill, Input, LoadingState, PageHeader } from "@masafa/ui";
import type { ColumnDef } from "@tanstack/react-table";
import { Bike, Car, CarFront, Image as ImageIcon, Plus, X } from "lucide-react";
import { useTableLabels } from "@/lib/labels";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Fragment, useState } from "react";
import { driverMocks } from "./mock-drivers";

const tone: Record<DriverStatus, NonNullable<BadgeProps["tone"]>> = {
  PENDING_DOCUMENTS: "neutral",
  UNDER_REVIEW: "info",
  APPROVED: "success",
  REJECTED: "danger",
  SUSPENDED: "warning",
};
const docTone = { PENDING: "info", APPROVED: "success", REJECTED: "danger" } as const;
type Decision = "APPROVE" | "REJECT" | "SUSPEND";

/** سجل كل المستندات المرفوعة (حتى المرفوضة والقديمة) بروابط عرض تنتهي بعد 5 دقائق، فنطلبها عند الفتح فقط. */
function DocumentHistory({ id }: { id: string }) {
  const t = useTranslations("admin.drivers");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "driver", id, mock],
    queryFn: async (): Promise<AdminDriverDetail> =>
      mock ? driverMocks.get(id) : (unwrap(await api.GET("/admin/drivers/{id}", { params: { path: { id } } })) as unknown as AdminDriverDetail),
    staleTime: 4 * 60_000,
  });
  if (q.isPending) return <LoadingState label={c("loading")} />;
  if (q.isError) return <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => q.refetch()} error={q.error} />;
  const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
  return (
    <ul className="flex flex-col gap-1 text-label" aria-label={t("history")}>
      {q.data.documentHistory.map((doc) => (
        <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-1.5 last:border-0">
          <span className="flex items-center gap-2">
            <span>{t(`docType.${doc.type}`)}{doc.app ? ` · ${t(`apps.${doc.app}`)}` : ""}</span>
            <Badge tone={docTone[doc.status]}>{t(`docStatus.${doc.status}`)}</Badge>
            {doc.reviewNote && <span className="text-caption text-muted">{doc.reviewNote}</span>}
          </span>
          <span className="flex items-center gap-2 text-caption text-muted">
            {doc.createdAt && fmtDate(fmt, doc.createdAt)}
            {doc.url && <a className="text-link" href={doc.url} target="_blank" rel="noreferrer">{t("view")}</a>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** لوحة المراجعة الجانبية (التصميم A05): المستندات بصورة مصغرة وقبول/رفض، سبب الرفض، واعتماد الحساب. */
export function ReviewPanel({ d, onClose }: { d: AdminDriver; onClose: () => void }) {
  const t = useTranslations("admin.drivers");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [history, setHistory] = useState(false);
  const [docDecisions, setDocDecisions] = useState<Record<string, "APPROVED" | "REJECTED">>({});
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const v = useTranslations("vehicle");
  /** معتمد وأضاف مستند مركبة لتطبيق تاني: القرار على المستند فقط والحساب يفضل معتمد. */
  const docsOnly = d.status === "APPROVED" && !!d.hasPendingDocuments;
  const apps = (Object.keys(d.apps ?? {}) as DriverApp[]).filter((a) => d.apps?.[a]?.vehicle || d.documents.some((x) => x.app === a));
  type Group = { key: string; title: string; vehicle?: AdminDriver["vehicle"]; missing: string[]; docs: AdminDriverDocument[] };
  const groups: Group[] = apps.length
    ? ([
        { key: "personal", title: t("personalDocs"), missing: [], docs: d.documents.filter((x) => !x.app) },
        ...apps.map((a) => ({
          key: a,
          title: t("vehicleDocsFor", { app: t(`apps.${a}`) }),
          vehicle: d.apps?.[a]?.vehicle ?? null,
          missing: (d.apps?.[a]?.missingDocuments ?? []).filter((m) => m === "VEHICLE_LICENSE"),
          docs: d.documents.filter((x) => x.app === a),
        })),
      ] as Group[]).filter((g) => g.docs.length || g.vehicle !== undefined)
    : [{ key: "all", title: t("documents"), missing: [], docs: d.documents }];
  // مع التقسيم حسب التطبيق، رخصة المركبة الناقصة تظهر تحت مركبة كل تطبيق
  const personalMissing = apps.length ? d.missingDocuments.filter((m) => m !== "VEHICLE_LICENSE") : d.missingDocuments;

  const review = useMutation({
    mutationFn: async (decision: Decision) => {
      const documentDecisions = Object.entries(docDecisions).map(([documentId, status]) => ({ documentId, status }));
      if (mock) return driverMocks.review(d.id, decision, documentDecisions);
      return unwrap(
        await api.POST("/admin/drivers/{id}/review", {
          params: { path: { id: d.id } },
          body: { decision, ...(reason.trim() ? { reason: reason.trim() } : {}), ...(documentDecisions.length ? { documentDecisions } : {}) },
        }),
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "drivers"] });
      onClose();
    },
    onError: (e) => setError(e instanceof ApiError && e.status === 409 ? t("notReady") : e instanceof ApiError && e.code === "REASON_REQUIRED" ? t("reasonRequired") : c("error")),
  });
  const decide = (decision: Decision) => {
    if (decision !== "APPROVE" && !reason.trim()) return setError(t("reasonRequired"));
    setError(undefined);
    review.mutate(decision);
  };

  return (
    <Card className="flex flex-col gap-3 self-start" role="region" aria-label={`${t("reviewOf")} ${d.fullName ?? d.phone}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-body-lg font-bold">{t("reviewOf")} {d.fullName ?? <span dir="ltr">{d.phone}</span>}</h2>
        <Button variant="ghost" size="sm" aria-label={c("cancel")} onClick={onClose}><X className="size-4" aria-hidden /></Button>
      </div>
      {docsOnly && <p role="note" className="text-label text-muted">{t("newDocsHint")}</p>}
      {!docsOnly && personalMissing.length > 0 && <p className="text-label text-danger">{t("missing")}: {personalMissing.map((m) => t(`docType.${m}`)).join("، ")}</p>}
      {d.rejectionReason && <p className="text-label text-danger">{t("rejectionReason")}: {d.rejectionReason}</p>}
      {groups.map((g) => (
        <Fragment key={g.key}>
          <div className="flex flex-col gap-0.5">
            <h3 className="text-label font-bold">{g.title}</h3>
            {g.vehicle !== undefined && (
              <span className="text-caption text-muted">
                {g.vehicle ? [g.vehicle.type ? v(g.vehicle.type as never) : null, [g.vehicle.make, g.vehicle.model].filter(Boolean).join(" "), g.vehicle.plateNumber].filter(Boolean).join(" · ") : t("noVehicle")}
              </span>
            )}
            {g.missing.length > 0 && <span className="text-caption text-danger">{t("missing")}: {g.missing.map((m) => t(`docType.${m}`)).join("، ")}</span>}
          </div>
          <ul className="flex flex-col gap-2.5" aria-label={g.title}>
            {g.docs.map((doc) => {
              const state = docDecisions[doc.id] ?? doc.status;
              return (
                <li key={doc.id} className="flex items-center gap-2.5">
                  {doc.url ? (
                    <a href={doc.url} target="_blank" rel="noreferrer" className="h-11 w-16 flex-none overflow-hidden rounded-[6px] bg-[#D1FAE5]" aria-label={`${t("view")} ${t(`docType.${doc.type}`)}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={doc.url} alt="" className="size-full object-cover" />
                    </a>
                  ) : (
                    <span className="flex h-11 w-16 flex-none items-center justify-center rounded-[6px] bg-[#D1FAE5] text-[#065F46]"><ImageIcon className="size-4" aria-hidden /></span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-body">{t(`docType.${doc.type}`)}</span>
                    {state !== "PENDING" && <span className={`text-caption ${state === "APPROVED" ? "text-success" : "text-danger"}`}>{t(`docStatus.${state}`)}</span>}
                  </span>
                  <span className="flex gap-1.5">
                    <Button size="sm" variant={state === "APPROVED" ? "success" : "outline"} aria-pressed={state === "APPROVED"} aria-label={`${t("acceptDoc")} ${t(`docType.${doc.type}`)}`} onClick={() => setDocDecisions((x) => ({ ...x, [doc.id]: "APPROVED" }))}>{t("acceptDoc")}</Button>
                    <Button size="sm" variant={state === "REJECTED" ? "danger" : "outline"} aria-pressed={state === "REJECTED"} aria-label={`${t("rejectDoc")} ${t(`docType.${doc.type}`)}`} onClick={() => setDocDecisions((x) => ({ ...x, [doc.id]: "REJECTED" }))}>{t("rejectDoc")}</Button>
                  </span>
                </li>
              );
            })}
          </ul>
        </Fragment>
      ))}
      <Input label={t("reasonVisible")} value={reason} onChange={(e) => setReason(e.target.value)} />
      <Button className="w-full" disabled={review.isPending || (d.status === "APPROVED" && !docsOnly)} onClick={() => decide("APPROVE")}>{docsOnly ? t("saveDocDecisions") : t("approve")}</Button>
      <div className="flex flex-wrap items-center gap-4">
        {!docsOnly && <Button variant="link" className="!text-danger" disabled={review.isPending} onClick={() => decide("REJECT")}>{t("reject")}</Button>}
        <Button variant="link" className="!text-danger" disabled={review.isPending || d.status === "SUSPENDED"} onClick={() => decide("SUSPEND")}>{t("suspend")}</Button>
        <Button variant="link" aria-expanded={history} onClick={() => setHistory((h) => !h)}>{t("history")}</Button>
      </div>
      {error && <span role="alert" className="text-label text-danger">{error}</span>}
      {history && <DocumentHistory id={d.id} />}
    </Card>
  );
}

const TABS: (DriverStatus | "")[] = ["", "UNDER_REVIEW", "APPROVED", "SUSPENDED"];
const VEHICLE_ICON = { MOTORCYCLE: Bike, ECONOMY_CAR: Car, PREMIUM_CAR: CarFront } as const;
const maskPhone = (p: string) => {
  const local = p.replace(/^\+20/, "0");
  return local.length > 6 ? `${local.slice(0, 3)}${"•".repeat(local.length - 5)}${local.slice(-2)}` : local;
};

/** التصميم A05: تبويبات الحالة، جدول المناديب، ولوحة مراجعة جانبية. */
export function DriversView({ initialQuery = "" }: { initialQuery?: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const [status, setStatus] = useState<DriverStatus | "">("");
  const [selected, setSelected] = useState<string>();
  const [howTo, setHowTo] = useState(false);
  const [stack, setStack] = useState<(string | undefined)[]>([undefined]);
  const cursor = stack[stack.length - 1];
  const term = initialQuery.trim().toLowerCase();

  const fetchList = async (st: DriverStatus | "", cur?: string): Promise<AdminDriversPage> =>
    mock
      ? driverMocks.list(st || undefined)
      : (unwrap(await api.GET("/admin/drivers", { params: { query: { status: st || undefined, cursor: cur, limit: 20 } } })) as unknown as AdminDriversPage);
  const q = useQuery({ queryKey: ["admin", "drivers", status, cursor, mock], queryFn: () => fetchList(status, cursor) });
  const pending = useQuery({ queryKey: ["admin", "drivers", "UNDER_REVIEW", "count", mock], queryFn: () => fetchList("UNDER_REVIEW") });
  const next = q.data?.nextCursor ?? q.data?.page?.nextCursor;
  const items = (q.data?.items ?? []).filter((d) => !term || [d.fullName, d.phone].some((v) => v?.toLowerCase().includes(term)));
  const current = items.find((d) => d.id === selected);
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { maximumFractionDigits: 1 });
  const v = useTranslations("vehicle");

  const columns: ColumnDef<AdminDriver>[] = [
    { id: "name", header: t("admin.drivers.driver"), cell: ({ row }) => <span className="font-semibold">{row.original.fullName || <span className="font-normal text-muted">{t("admin.orders.noName")}</span>}</span> },
    { id: "phone", header: t("admin.drivers.phone"), cell: ({ row }) => <span dir="ltr" className="tabular-nums" title={row.original.phone}>{maskPhone(row.original.phone)}</span> },
    {
      id: "vehicle",
      header: t("admin.drivers.vehicle"),
      cell: ({ row }) => {
        const d = row.original;
        const perApp = (["DELIVERY", "RIDE"] as const).filter((a) => d.apps?.[a]?.vehicle?.type);
        const entries: { app?: DriverApp; type?: string; ready?: boolean }[] = perApp.length
          ? perApp.map((a) => ({ app: a, type: d.apps![a]!.vehicle!.type, ready: d.apps![a]!.ready }))
          : [{ type: d.vehicle?.type ?? (d as AdminDriver & { vehicleType?: string | null }).vehicleType ?? undefined }];
        const shown = entries.filter((e) => e.type && e.type in VEHICLE_ICON);
        if (!shown.length) return <span className="text-muted">—</span>;
        return (
          <span className="flex flex-wrap items-center gap-2">
            {shown.map((e) => {
              const Icon = VEHICLE_ICON[e.type as keyof typeof VEHICLE_ICON];
              const label = [e.app ? t(`admin.drivers.apps.${e.app}`) : null, v(e.type as never), e.app ? (e.ready ? t("admin.drivers.appReady") : t("admin.drivers.appPending")) : null].filter(Boolean).join(" · ");
              return (
                <span key={e.app ?? "v"} title={label} aria-label={label} role="img" className={`inline-flex items-center gap-1 ${e.app && !e.ready ? "text-muted" : ""}`}>
                  <Icon className="size-5" strokeWidth={1.8} aria-hidden />
                  <span className="text-caption">{v(e.type as never)}</span>
                </span>
              );
            })}
          </span>
        );
      },
    },
    { id: "rating", header: t("admin.drivers.rating"), cell: ({ row }) => (row.original.rating > 0 ? <span className="tabular-nums">{nf.format(row.original.rating)} ★</span> : <span className="text-muted">—</span>) },
    { id: "status", header: t("admin.drivers.statusCol"), cell: ({ row }) => <Badge tone={tone[row.original.status]}>{t(`admin.drivers.status.${row.original.status}`)}</Badge> },
    {
      id: "act",
      header: "",
      cell: ({ row }) =>
        row.original.status === "UNDER_REVIEW" || row.original.status === "PENDING_DOCUMENTS" || (row.original.status === "APPROVED" && row.original.hasPendingDocuments) ? (
          <span className="flex items-center gap-2">
            <Button variant="link" aria-label={`${t("admin.drivers.reviewDocs")} ${row.original.fullName ?? row.original.phone}`} onClick={() => setSelected(row.original.id)}>
              {t("admin.drivers.reviewDocs")}
            </Button>
            {row.original.status === "APPROVED" && <Badge tone="info">{t("admin.drivers.newDocs")}</Badge>}
          </span>
        ) : (
          <Link href={`/drivers/${row.original.id}`} aria-label={`${t("admin.drivers.view")} ${row.original.fullName ?? row.original.phone}`} className="text-label font-bold text-link underline underline-offset-4">
            {t("admin.drivers.view")}
          </Link>
        ),
    },
  ];
  const pendingCount = pending.data?.items.length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("admin.nav.drivers")} actions={<Button aria-expanded={howTo} onClick={() => setHowTo((x) => !x)}><Plus className="size-[18px]" aria-hidden />{t("admin.drivers.add")}</Button>} />
      {howTo && <Card role="note" className="text-label">{t("admin.drivers.addHint")}</Card>}
      <div role="group" aria-label={t("admin.drivers.filter")} className="flex flex-wrap gap-1.5">
        {TABS.map((st) => (
          <FilterPill key={st || "all"} selected={status === st} onClick={() => { setStatus(st); setStack([undefined]); setSelected(undefined); }}>
            {st === "" ? t("common.all") : st === "UNDER_REVIEW" ? `${t("admin.drivers.pendingReview")}${pendingCount != null ? ` (${nf.format(pendingCount)})` : ""}` : t(`admin.drivers.status.${st}`)}
          </FilterPill>
        ))}
      </div>
      <div className={current ? "grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]" : "flex flex-col"}>
        <DataTable
          columns={columns}
          data={items}
          getRowId={(r) => r.id}
          isLoading={q.isPending}
          error={q.isError && q.error}
          onRetry={() => q.refetch()}
          labels={labels}
          pagination={{ page: stack.length, canPrev: stack.length > 1, canNext: !!next, onPrev: () => setStack((x) => x.slice(0, -1)), onNext: () => next && setStack((x) => [...x, next]) }}
        />
        {current && <ReviewPanel key={current.id} d={current} onClose={() => setSelected(undefined)} />}
      </div>
    </div>
  );
}
