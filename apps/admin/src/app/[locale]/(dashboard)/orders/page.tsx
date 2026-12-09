import { setRequestLocale } from "next-intl/server";
import { OrdersTable } from "./orders-table";

export default async function OrdersPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q } = await searchParams;
  setRequestLocale(locale);
  return (
    <div className="flex flex-col gap-6">
      <OrdersTable key={q ?? ""} initialQuery={q ?? ""} />
    </div>
  );
}
