import { setRequestLocale } from "next-intl/server";
import { DriverProfile } from "./driver-profile";

export default async function DriverPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <DriverProfile id={id} />;
}
