import { setRequestLocale } from "next-intl/server";
import { MerchantsView } from "./merchants-view";

export default async function MerchantsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <MerchantsView />;
}
