import { setRequestLocale } from "next-intl/server";
import { MarketingView } from "./marketing-view";

export default async function MarketingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <MarketingView />;
}
