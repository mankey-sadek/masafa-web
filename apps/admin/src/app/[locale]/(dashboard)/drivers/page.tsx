import { setRequestLocale } from "next-intl/server";
import { DriversView } from "./drivers-view";

export default async function DriversPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q } = await searchParams;
  setRequestLocale(locale);
  return <DriversView key={q ?? ""} initialQuery={q ?? ""} />;
}
