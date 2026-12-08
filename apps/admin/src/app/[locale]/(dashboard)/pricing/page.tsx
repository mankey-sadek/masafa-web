import { getTranslations, setRequestLocale } from "next-intl/server";
import { ParcelRates } from "./parcel-rates";
import { RideFareRules } from "./ride-fare-rules";

export default async function PricingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin.nav");
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-h1 font-bold">{t("pricing")}</h1>
      <RideFareRules />
      <ParcelRates />
    </div>
  );
}
