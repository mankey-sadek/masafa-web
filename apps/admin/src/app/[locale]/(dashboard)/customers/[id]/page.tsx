import { setRequestLocale } from "next-intl/server";
import { CustomerProfile } from "./customer-profile";

export default async function CustomerPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <CustomerProfile id={id} />;
}
