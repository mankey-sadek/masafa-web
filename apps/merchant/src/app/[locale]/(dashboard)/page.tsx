import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrdersBoard } from "./orders-board";

export default async function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("merchant.nav");
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("orders")}</h1>
      <OrdersBoard />
    </div>
  );
}
