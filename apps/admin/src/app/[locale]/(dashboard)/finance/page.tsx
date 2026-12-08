import { setRequestLocale } from "next-intl/server";
import { FinanceView } from "./finance-view";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <FinanceView />;
}
