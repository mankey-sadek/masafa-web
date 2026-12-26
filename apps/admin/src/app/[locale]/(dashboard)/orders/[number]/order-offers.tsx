"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, type BadgeProps, Card, CardTitle } from "@masafa/ui";
import { fmtDate } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useNumberFormat } from "@/lib/labels";
import { dispatchMocks, type DispatchOffer, type OfferOutcome } from "../../dispatch/mock-dispatch";

const TONE: Record<OfferOutcome, NonNullable<BadgeProps["tone"]>> = { PENDING: "info", ACCEPTED: "success", REJECTED: "danger", EXPIRED: "warning", TAKEN: "neutral", CANCELLED: "neutral" };

/** الطلب اتعرض على مين، بأي تكلفة، ورد بإيه وليه. السجل بيتحذف بعد 30 يوم. */
export function OrderOffers({ orderId, live }: { orderId: string; live: boolean }) {
  const t = useTranslations("admin.dispatch");
  const locale = useLocale();
  const { num } = useNumberFormat(locale);
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "dispatch", "offers", orderId, mock],
    refetchInterval: live ? 15_000 : false,
    queryFn: async (): Promise<{ items: DispatchOffer[] }> => (mock ? dispatchMocks.offers() : (unwrap(await api.GET("/admin/dispatch/offers", { params: { query: { jobId: orderId } } })) as unknown as { items: DispatchOffer[] })),
  });
  const time = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "medium" });
  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("offers")}>
      <CardTitle>{t("offers")}</CardTitle>
      {!q.data?.items.length ? (
        <p className="text-label text-muted">{q.isPending ? "…" : q.isError ? t("offersFailed") : t("noOffers")}</p>
      ) : (
        <ul className="flex max-h-96 flex-col overflow-y-auto">
          {q.data.items.map((o) => (
            <li key={`${o.offerId}:${o.driverId}`} className="flex flex-col gap-1 border-b border-border py-2.5 last:border-0">
              <span className="flex items-center gap-2">
                <span className="flex-1 font-semibold">{o.driverName ?? o.driverId.slice(0, 8)}</span>
                <Badge tone={TONE[o.outcome]}>{t(`outcome.${o.outcome}`)}</Badge>
              </span>
              <span className="text-caption text-muted">
                {[
                  fmtDate(time, o.sentAt),
                  o.mode && t(`mode.${o.mode}`),
                  o.distanceM != null && t("km", { n: num(o.distanceM / 1000) }),
                  o.stack && t(`stack.${o.stack}`),
                  o.reason && t(`reason.${o.reason}`),
                ].filter(Boolean).join(" · ")}
              </span>
              {o.cost != null && (
                <span className="text-caption text-muted">
                  {t("cost", { total: num(o.cost), delay: num(o.delayMin ?? 0), wait: num(o.waitMin ?? 0), travel: num(o.travelMin ?? 0), fair: num(o.fairness ?? 0) })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
