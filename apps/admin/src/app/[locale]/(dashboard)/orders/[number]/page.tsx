import { setRequestLocale } from "next-intl/server";
import { OrderDetailView } from "./order-detail";

export default async function OrderDetailPage({ params }: { params: Promise<{ locale: string; number: string }> }) {
  const { locale, number } = await params;
  setRequestLocale(locale);
  return <OrderDetailView number={number.replace(/\D/g, "")} />;
}
