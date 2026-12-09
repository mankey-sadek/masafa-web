"use client";

import { unwrap, type ZoneSummary } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Card, ErrorState, LoadingState } from "@masafa/ui";
import { formatMoney } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { adminMocks } from "@/lib/mocks";

/** رسوم توصيل الطلبات لكل منطقة (تُعدَّل من شاشة المناطق) ونصيب المنصة منها (الإعدادات). */
export function DeliveryFees() {
  const t = useTranslations("admin.pricing");
  const tc = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const zones = useQuery({
    queryKey: ["admin", "zones", mock],
    queryFn: async (): Promise<ZoneSummary[]> => (mock ? adminMocks.zones() : (unwrap(await api.GET("/admin/zones")) as unknown as ZoneSummary[])),
  });
  type Fees = { deliveryBaseFee?: number; deliveryPerKm?: number; isActive?: boolean };
  return (
    <section className="flex flex-col gap-4" aria-labelledby="delivery-pricing">
      <div>
        <h2 id="delivery-pricing" className="text-h2 font-bold">{t("deliveryTitle")}</h2>
        <p className="text-label text-muted">{t("deliveryHint")}</p>
      </div>
      {zones.isPending ? (
        <LoadingState label={tc("loading")} />
      ) : zones.isError ? (
        <ErrorState onRetry={() => zones.refetch()} error={zones.error} />
      ) : (
        <Card className="overflow-x-auto p-2">
          <table className="ms-zebra w-full text-body" aria-label={t("deliveryTitle")}>
            <thead className="text-caption text-muted">
              <tr>
                {["zone", "deliveryBase", "deliveryPerKm"].map((h) => <th key={h} className="px-3 py-2 text-start font-medium">{t(h)}</th>)}
                <th className="px-3 py-2"><span className="sr-only">{t("actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {zones.data.map((z) => {
                const f = z as ZoneSummary & Fees;
                return (
                  <tr key={z.id}>
                    <td className="px-3 py-2 font-semibold">{locale === "ar" ? z.nameAr : z.nameEn}</td>
                    <td className="px-3 py-2 tabular-nums">{f.deliveryBaseFee == null ? "—" : formatMoney(f.deliveryBaseFee, locale)}</td>
                    <td className="px-3 py-2 tabular-nums">{f.deliveryPerKm == null ? "—" : formatMoney(f.deliveryPerKm, locale)}</td>
                    <td className="px-3 py-2 text-end"><Link href="/zones" className="text-label font-semibold text-link">{t("edit")}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
      <p className="text-label text-muted">
        {t("commissionNote")} <Link href="/settings" className="font-semibold text-link">{t("openSettings")}</Link>
      </p>
    </section>
  );
}
