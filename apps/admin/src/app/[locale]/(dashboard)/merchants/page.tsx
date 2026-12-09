import { setRequestLocale } from "next-intl/server";
import { MerchantsView } from "./merchants-view";

export default async function MerchantsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q } = await searchParams;
  setRequestLocale(locale);
  return <MerchantsView key={q ?? ""} initialQuery={q ?? ""} />;
}
