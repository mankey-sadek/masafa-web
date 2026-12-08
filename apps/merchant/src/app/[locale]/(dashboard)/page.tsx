import { Card, EmptyState } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCurrentStore } from "@/lib/session";
import { OrdersBoard } from "./orders-board";

export default async function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const { user, storeId } = await getCurrentStore();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("merchant.nav.orders")}</h1>
      {storeId ? (
        <OrdersBoard storeId={storeId} />
      ) : (
        <Card>
          <EmptyState title={t("merchant.orders.noStore")} />
        </Card>
      )}
    </div>
  );
}
