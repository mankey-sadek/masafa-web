import { setRequestLocale } from "next-intl/server";
import { PricingView } from "./pricing-view";

export default async function PricingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PricingView />;
}
