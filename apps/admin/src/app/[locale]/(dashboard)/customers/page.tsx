import { setRequestLocale } from "next-intl/server";
import { CustomersView } from "./customers-view";

export default async function CustomersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <CustomersView />;
}
