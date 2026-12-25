import { setRequestLocale } from "next-intl/server";
import { BillDetailView } from "./bill-detail";

export default async function BillDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <BillDetailView id={id} />;
}
