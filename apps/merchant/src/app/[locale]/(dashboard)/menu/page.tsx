import { Card, EmptyState, PageHeader } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCurrentStore } from "@/lib/session";
import { MenuView } from "./menu-view";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const { storeId } = await getCurrentStore();
  return (
    <div className="flex flex-col gap-6">
      {storeId ? (
        <MenuView storeId={storeId} />
      ) : (
        <>
          <PageHeader title={t("merchant.nav.menu")} subtitle={t("merchant.menu.subtitle")} />
          <Card><EmptyState title={t("merchant.orders.noStore")} /></Card>
        </>
      )}
    </div>
  );
}
