import { Card, EmptyState } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCurrentStore } from "@/lib/session";
import { StatementView } from "./statement-view";

export default async function StatementPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const { storeId } = await getCurrentStore();
  return (
    storeId ? <StatementView storeId={storeId} /> : (
      <div className="flex flex-col gap-6">
        <h1 className="text-h1 font-bold">{t("merchant.nav.statement")}</h1>
        <Card><EmptyState title={t("merchant.orders.noStore")} /></Card>
      </div>
    )
  );
}
