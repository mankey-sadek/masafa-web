import { getTranslations, setRequestLocale } from "next-intl/server";
import { Campaigns } from "./campaigns";
import { Templates } from "./templates";

export default async function MarketingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin");
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-h1 font-bold">{t("nav.marketing")}</h1>
        <p className="text-label text-muted">{t("marketing.pushNote")}</p>
      </div>
      <Campaigns />
      <Templates />
    </div>
  );
}
