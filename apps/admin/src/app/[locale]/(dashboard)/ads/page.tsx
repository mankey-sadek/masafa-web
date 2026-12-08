import { setRequestLocale } from "next-intl/server";
import { AdsView } from "./ads-view";

export default async function AdsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdsView />;
}
