import { Card, EmptyState, PageHeader } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCurrentStore } from "@/lib/session";
import { DraftRedirect } from "./draft-redirect";
import { OrdersBoard } from "./orders-board";

export default async function OrdersPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations();
  const { storeId } = await getCurrentStore();

  return (
    <div className="flex flex-col gap-6">
      {storeId ? (
        <><DraftRedirect storeId={storeId} /><OrdersBoard key={q ?? ""} storeId={storeId} q={q} /></>
      ) : (
        <Card>
          <PageHeader title={t("merchant.nav.orders")} />
          <EmptyState title={t("merchant.orders.noStore")} />
        </Card>
      )}
    </div>
  );
}
