import { Card, EmptyState, PageHeader } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCurrentStore } from "@/lib/session";
import { PromotionsView } from "./promotions-view";

export default async function PromotionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const { storeId } = await getCurrentStore();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("merchant.nav.promotions")} subtitle={t("merchant.promotions.subtitle")} />
      {storeId ? <PromotionsView storeId={storeId} /> : <Card><EmptyState title={t("merchant.orders.noStore")} /></Card>}
    </div>
  );
}
