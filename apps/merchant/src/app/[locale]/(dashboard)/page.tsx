import { Card, EmptyState } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getSessionUser } from "@/lib/session";
import { OrdersBoard } from "./orders-board";

export default async function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const user = await getSessionUser();
  // TODO: محوّل بين المتاجر عندما يملك الحساب أكثر من متجر
  const storeId = user?.storeIds[0];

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
