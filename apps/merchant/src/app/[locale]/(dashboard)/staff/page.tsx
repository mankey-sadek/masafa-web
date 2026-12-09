import { Card, EmptyState } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCurrentStore } from "@/lib/session";
import { StaffView } from "./staff-view";

export default async function StaffPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const { user, storeId } = await getCurrentStore();
  return (
    <div className="flex flex-col gap-6">
      {!storeId || !user ? (
        <><h1 className="text-h1 font-bold">{t("merchant.nav.staff")}</h1><Card><EmptyState title={t("merchant.orders.noStore")} /></Card></>
      ) : user.role !== "MERCHANT_OWNER" ? (
        <><h1 className="text-h1 font-bold">{t("merchant.nav.staff")}</h1><Card><EmptyState title={t("merchant.staff.ownerOnly")} /></Card></>
      ) : (
        <StaffView storeId={storeId} selfId={user.id} />
      )}
    </div>
  );
}
