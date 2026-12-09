"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button } from "@masafa/ui";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { useState } from "react";

type Report = "ORDERS" | "STORES" | "DRIVERS" | "SETTLEMENTS";
interface ExportJob { id: string; status: "QUEUED" | "RUNNING" | "DONE" | "FAILED"; filename?: string; error?: string | null }

const POLL_MS = 1500;
const MAX_POLLS = 80; // ~2 دقيقة
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** تصدير Excel: يطلب المهمة، ينتظر DONE، ثم ينزل الملف عبر نفس الجلسة. */
export function ExportButton({ report, range, label, variant = "outline" }: { report: Report; range: { from: string; to: string }; label?: string; variant?: "outline" | "link" }) {
  const t = useTranslations("admin.reports");
  const { api, mock } = useApi();
  const [state, setState] = useState<"idle" | "working" | "error">("idle");

  const run = async () => {
    setState("working");
    try {
      if (mock) {
        await sleep(400);
        save(new Blob([`report,from,to\n${report},${range.from},${range.to}\n`], { type: "text/csv" }), `${report.toLowerCase()}-${range.from}-${range.to}.csv`);
        setState("idle");
        return;
      }
      let job = unwrap(await api.POST("/exports", { body: { report, format: "XLSX", filters: range } })) as unknown as ExportJob;
      for (let i = 0; job.status !== "DONE" && job.status !== "FAILED" && i < MAX_POLLS; i++) {
        await sleep(POLL_MS);
        job = unwrap(await api.GET("/exports/{jobId}", { params: { path: { jobId: job.id } } })) as unknown as ExportJob;
      }
      if (job.status !== "DONE") throw new ApiError(500, { code: job.status === "FAILED" ? "EXPORT_FAILED" : "EXPORT_TIMEOUT", message: job.error ?? "" } as never);
      const res = await api.GET("/exports/{jobId}/download", { params: { path: { jobId: job.id } }, parseAs: "blob" });
      if (!res.response.ok || !res.data) throw new ApiError(res.response.status, null);
      save(res.data as Blob, job.filename ?? `${report.toLowerCase()}-${range.from}-${range.to}.xlsx`);
      setState("idle");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button variant={variant} aria-label={t(`export.${report}`)} title={t(`export.${report}`)} disabled={state === "working"} onClick={run}>
        {variant === "outline" && <Upload className="size-[18px]" aria-hidden />}
        {state === "working" ? t("exporting") : (label ?? t("exportShort"))}
      </Button>
      {state === "error" && <span role="alert" className="text-caption text-danger">{t("exportFailed")}</span>}
    </div>
  );
}
