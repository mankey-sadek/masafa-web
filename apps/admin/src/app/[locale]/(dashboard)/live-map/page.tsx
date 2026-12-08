import { setRequestLocale } from "next-intl/server";
import { LiveMapView } from "./live-map-view";

export default async function LiveMapPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LiveMapView />;
}
