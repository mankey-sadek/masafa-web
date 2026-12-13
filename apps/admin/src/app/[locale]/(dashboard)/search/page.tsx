import { setRequestLocale } from "next-intl/server";
import { SearchView } from "./search-view";

export default async function SearchPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { q } = await searchParams;
  return <SearchView q={q?.trim() ?? ""} />;
}
