import { setRequestLocale } from "next-intl/server";
import { BannersView } from "./banners-view";

export default async function BannersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <BannersView />;
}
