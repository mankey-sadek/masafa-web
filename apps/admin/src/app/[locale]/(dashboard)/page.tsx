import { StatCard } from "@masafa/ui";
import { formatMoney } from "@masafa/utils";
import { getTranslations, setRequestLocale } from "next-intl/server";

export default async function DashboardPage({ params }: { params: Promise<{ locale: "ar" | "en" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin");
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");

  // أرقام توضيحية إلى أن تجهز خدمة admin-reporting
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-h1 font-bold">{t("nav.dashboard")}</h1>
        <p className="text-label text-tertiary">{t("kpi.sample")}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("kpi.ordersToday")} value={nf.format(1284)} />
        <StatCard label={t("kpi.activeDrivers")} value={nf.format(312)} />
        <StatCard label={t("kpi.revenueToday")} value={formatMoney(18_457_050, locale)} />
        <StatCard label={t("kpi.avgDelivery")} value={`${nf.format(27)} ${locale === "ar" ? "دقيقة" : "min"}`} />
      </div>
    </div>
  );
}
