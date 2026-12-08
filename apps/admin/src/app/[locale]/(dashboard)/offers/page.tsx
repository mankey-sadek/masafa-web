import { setRequestLocale } from "next-intl/server";
import { OffersView } from "./offers-view";

export default async function OffersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <OffersView />;
}
