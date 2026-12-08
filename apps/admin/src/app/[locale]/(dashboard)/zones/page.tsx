import { setRequestLocale } from "next-intl/server";
import { ZonesView } from "./zones-view";

export default async function ZonesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ZonesView />;
}
