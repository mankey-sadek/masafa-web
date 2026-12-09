import { Card, EmptyState } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCurrentStore } from "@/lib/session";
import { SummaryView } from "./summary-view";

export default async function ReportsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const { storeId } = await getCurrentStore();
  return (
    storeId ? <SummaryView storeId={storeId} /> : (
      <div className="flex flex-col gap-6">
        <h1 className="text-h1 font-bold">{t("merchant.nav.reports")}</h1>
        <Card><EmptyState title={t("merchant.orders.noStore")} /></Card>
      </div>
    )
  );
}
