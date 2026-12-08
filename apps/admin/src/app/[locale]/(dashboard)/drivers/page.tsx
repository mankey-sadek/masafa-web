import { setRequestLocale } from "next-intl/server";
import { DriversView } from "./drivers-view";

export default async function DriversPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <DriversView />;
}
