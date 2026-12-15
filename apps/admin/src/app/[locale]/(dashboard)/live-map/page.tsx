import { setRequestLocale } from "next-intl/server";
import { LiveMapView } from "./live-map-view";

// المفتاح بيتقري من بيئة السيرفر وقت الطلب (مش وقت البناء).
export const dynamic = "force-dynamic";

export default async function LiveMapPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // مفتاح متصفح (مقيّد بنطاق اللوحة) من بيئة السيرفر وقت التشغيل، فمش محتاج إعادة بناء.
  return <LiveMapView mapsKey={process.env.GOOGLE_MAPS_BROWSER_KEY || undefined} />;
}
