import { setRequestLocale } from "next-intl/server";
import { ErrandDetailView } from "./errand-detail";

export default async function ErrandDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <ErrandDetailView id={id} />;
}
