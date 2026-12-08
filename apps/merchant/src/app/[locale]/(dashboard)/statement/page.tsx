import { Card, EmptyState } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getSessionUser } from "@/lib/session";
import { StatementView } from "./statement-view";

export default async function StatementPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const storeId = (await getSessionUser())?.storeIds[0];
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("merchant.nav.statement")}</h1>
      {storeId ? <StatementView storeId={storeId} /> : <Card><EmptyState title={t("merchant.orders.noStore")} /></Card>}
    </div>
  );
}
