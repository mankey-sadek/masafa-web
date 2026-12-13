"use client";

import { fmtDate } from "@masafa/utils";
import { Card, CardTitle, LoadingState } from "@masafa/ui";
import { useLocale, useTranslations } from "next-intl";

export type DriverStats = {
  driverId?: string;
  month: {
    from: string; to: string; earnings: number; completedJobs: number; assignedJobs: number; cancelledJobs: number; cancelledByDriver: number;
    cancelRate: number | null; offersReceived: number | null; offersAccepted: number | null; offersDeclined: number | null; acceptanceRate: number | null; onlineHours: number | null;
  };
  daily: { day: string; jobs: number }[];
};
export type PayoutAccount = { bankName?: string; holderName?: string; ibanLast4?: string; ibanMasked?: string; updatedAt?: string };

export function mockDriverStats(): DriverStats {
  const today = new Date();
  const daily = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today.getTime() - (13 - i) * 86_400_000);
    return { day: d.toISOString().slice(0, 10), jobs: [9, 14, 12, 8, 15, 11, 13, 7, 10, 6, 12, 9, 14, 5][i]! };
  });
  return {
    month: { from: daily[0]!.day, to: daily[13]!.day, earnings: 1_245_000, completedJobs: 145, assignedJobs: 150, cancelledJobs: 5, cancelledByDriver: 4, cancelRate: 3, offersReceived: 170, offersAccepted: 156, offersDeclined: 14, acceptanceRate: 92, onlineHours: 146 },
    daily,
  };
}

/** التصميم A21: الرحلات اليومية آخر ١٤ يوم (أعمدة). */
export function DailyJobs({ days, loading }: { days: DriverStats["daily"]; loading: boolean }) {
  const t = useTranslations("admin.driverProfile");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  const fmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { day: "numeric", month: "short" });
  const max = Math.max(1, ...days.map((d) => d.jobs));
  const total = days.reduce((a, d) => a + d.jobs, 0);
  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("daily")}>
      <CardTitle>{t("daily")}</CardTitle>
      {loading ? (
        <LoadingState rows={3} columns={1} />
      ) : days.length === 0 ? (
        <p className="text-label text-muted">{t("noDaily")}</p>
      ) : (
        <>
          <div className="flex h-48 items-end gap-2 border-b border-black/10" role="img" aria-label={t("dailySummary", { n: nf.format(total), days: nf.format(days.length) })}>
            {days.map((d) => (
              <div key={d.day} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[11px] text-muted opacity-0 tabular-nums transition-opacity group-hover:opacity-100">{nf.format(d.jobs)}</span>
                <div className="w-full max-w-7 rounded-t-[6px] bg-[#D4D4D8] transition-colors group-hover:bg-[var(--ms-mint-500)]" style={{ height: `${(d.jobs / max) * 100}%` }} title={`${fmtDate(fmt, d.day)}: ${nf.format(d.jobs)}`} />
              </div>
            ))}
          </div>
          <div className="flex gap-2 text-[11px] text-muted" aria-hidden>
            {days.map((d, i) => <span key={d.day} className="flex-1 text-center">{i % 2 === 0 ? nf.format(new Date(d.day).getDate()) : ""}</span>)}
          </div>
        </>
      )}
    </Card>
  );
}
