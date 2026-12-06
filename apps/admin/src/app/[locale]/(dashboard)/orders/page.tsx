import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrdersTable } from "./orders-table";

export default async function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin.nav");
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("orders")}</h1>
      <OrdersTable />
    </div>
  );
}
