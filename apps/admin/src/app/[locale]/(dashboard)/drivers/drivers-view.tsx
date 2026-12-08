"use client";

import { ApiError, unwrap, type AdminDriver, type AdminDriverDetail, type AdminDriversPage, type DriverStatus } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Button, Card, EmptyState, ErrorState, Input, LoadingState, Select } from "@masafa/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { driverMocks } from "./mock-drivers";

const STATUSES: DriverStatus[] = ["UNDER_REVIEW", "PENDING_DOCUMENTS", "APPROVED", "REJECTED", "SUSPENDED"];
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
            <span>{t(`docType.${doc.type}`)}</span>
            <Badge tone={docTone[doc.status]}>{t(`docStatus.${doc.status}`)}</Badge>
            {doc.reviewNote && <span className="text-caption text-muted">{doc.reviewNote}</span>}
          </span>
          <span className="flex items-center gap-2 text-caption text-muted">
            {doc.createdAt && fmt.format(new Date(doc.createdAt))}
            {doc.url && <a className="text-link" href={doc.url} target="_blank" rel="noreferrer">{t("view")}</a>}
          </span>
        </li>
      ))}
    </ul>
  );
}

function DriverCard({ d }: { d: AdminDriver }) {
  const t = useTranslations("admin.drivers");
  const c = useTranslations("common");
  const v = useTranslations("vehicle");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [open, setOpen] = useState(d.status === "UNDER_REVIEW");
  const [history, setHistory] = useState(false);
  const [docDecisions, setDocDecisions] = useState<Record<string, "APPROVED" | "REJECTED">>({});
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();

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
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "drivers"] }),
    onError: (e) => setError(e instanceof ApiError && e.status === 409 ? t("notReady") : e instanceof ApiError && e.code === "REASON_REQUIRED" ? t("reasonRequired") : c("error")),
  });

  const decide = (decision: Decision) => {
    if (decision !== "APPROVE" && !reason.trim()) return setError(t("reasonRequired"));
    setError(undefined);
    review.mutate(decision);
  };

  const vehicle = d.vehicle;
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="font-semibold">{d.fullName ?? "—"}</span>
          <span className="text-label text-muted" dir="ltr">{d.phone}</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={tone[d.status]}>{t(`status.${d.status}`)}</Badge>
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{t("review")}</Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-label text-muted">
        {vehicle?.type && <span>{t("vehicle")}: {v(vehicle.type as "ECONOMY_CAR")} {[vehicle.make, vehicle.model].filter(Boolean).join(" ")}</span>}
        {vehicle?.plateNumber && <span>{t("plate")}: {vehicle.plateNumber}</span>}
        {d.rating > 0 && <span>{t("rating")}: {d.rating.toFixed(1)}</span>}
        {d.missingDocuments.length > 0 && (
          <span className="text-danger">{t("missing")}: {d.missingDocuments.map((m) => t(`docType.${m}`)).join("، ")}</span>
        )}
      </div>
      {d.rejectionReason && <p className="text-label text-danger">{t("rejectionReason")}: {d.rejectionReason}</p>}

      {open && (
        <div className="flex flex-col gap-4 border-t border-border pt-3">
          {d.documents.length > 0 && (
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2" aria-label={t("documents")}>
              {d.documents.map((doc) => {
                const decided = docDecisions[doc.id];
                return (
                  <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-body font-medium">{t(`docType.${doc.type}`)}</span>
                      <Badge tone={docTone[decided ?? doc.status]}>{t(`docStatus.${decided ?? doc.status}`)}</Badge>
                    </div>
                    <div className="flex gap-1">
                      {doc.url && (
                        <a className="inline-flex min-h-9 items-center px-2 text-label text-link" href={doc.url} target="_blank" rel="noreferrer">{t("view")}</a>
                      )}
                      <Button size="sm" variant={decided === "APPROVED" ? "primary" : "outline"} onClick={() => setDocDecisions((s) => ({ ...s, [doc.id]: "APPROVED" }))}>{t("acceptDoc")}</Button>
                      <Button size="sm" variant={decided === "REJECTED" ? "danger" : "outline"} onClick={() => setDocDecisions((s) => ({ ...s, [doc.id]: "REJECTED" }))}>{t("rejectDoc")}</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {d.documents.some((doc) => !doc.url) && <p className="text-caption text-tertiary">{t("noPreview")}</p>}
          <div>
            <Button size="sm" variant="ghost" aria-expanded={history} onClick={() => setHistory((h) => !h)}>{t("history")}</Button>
            {history && <DocumentHistory id={d.id} />}
          </div>
          <Input label={t("reason")} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="brand" disabled={review.isPending || d.status === "APPROVED"} onClick={() => decide("APPROVE")}>{t("approve")}</Button>
            <Button variant="outline" disabled={review.isPending} onClick={() => decide("REJECT")}>{t("reject")}</Button>
            <Button variant="danger" disabled={review.isPending || d.status === "SUSPENDED"} onClick={() => decide("SUSPEND")}>{t("suspend")}</Button>
            {error && <span role="alert" className="text-label text-danger">{error}</span>}
            {review.isSuccess && <span role="status" className="text-label text-success">{c("saved")}</span>}
          </div>
        </div>
      )}
    </Card>
  );
}

export function DriversView() {
  const t = useTranslations();
  const { api, mock } = useApi();
  const [status, setStatus] = useState<DriverStatus | "">("UNDER_REVIEW");
  const [stack, setStack] = useState<(string | undefined)[]>([undefined]);
  const cursor = stack[stack.length - 1];

  const q = useQuery({
    queryKey: ["admin", "drivers", status, cursor, mock],
    queryFn: async (): Promise<AdminDriversPage> =>
      mock
        ? driverMocks.list(status || undefined)
        : (unwrap(await api.GET("/admin/drivers", { params: { query: { status: status || undefined, cursor, limit: 20 } } })) as unknown as AdminDriversPage),
  });
  const next = q.data?.nextCursor ?? q.data?.page?.nextCursor;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-h1 font-bold">{t("admin.nav.drivers")}</h1>
        <div className="w-64">
          <Select label={t("admin.drivers.filter")} value={status} onChange={(e) => { setStatus(e.target.value as DriverStatus | ""); setStack([undefined]); }}>
            <option value="">{t("common.all")}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`admin.drivers.status.${s}`)}</option>)}
          </Select>
        </div>
      </div>
      {q.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : q.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => q.refetch()} error={q.error} />
      ) : q.data.items.length === 0 ? (
        <Card><EmptyState title={t("common.empty")} /></Card>
      ) : (
        <div className="ms-stagger flex flex-col gap-3">{q.data.items.map((d) => <DriverCard key={d.id} d={d} />)}</div>
      )}
      <nav className="flex items-center justify-between text-label text-muted" aria-label="pagination">
        <span>{t("common.page", { page: stack.length })}</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={stack.length <= 1} onClick={() => setStack((s) => s.slice(0, -1))}>{t("common.previous")}</Button>
          <Button size="sm" variant="outline" disabled={!next} onClick={() => next && setStack((s) => [...s, next])}>{t("common.next")}</Button>
        </div>
      </nav>
    </div>
  );
}
