import { setRequestLocale } from "next-intl/server";
import { CustomersView } from "./customers-view";

export default async function CustomersPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q } = await searchParams;
  setRequestLocale(locale);
  return <CustomersView key={q ?? ""} initialQuery={q ?? ""} />;
}
