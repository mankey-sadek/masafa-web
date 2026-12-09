import { AuthShell } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getCurrentStore } from "@/lib/session";
import { PendingView } from "./pending-view";

/** التصميم W05: متجرك قيد المراجعة (المتجر لسه مسودة، الإدارة هي اللي بتنشره). */
export default async function PendingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user, storeId } = await getCurrentStore();
  if (!user) redirect({ href: "/login", locale });
  const t = await getTranslations();
  return (
    <AuthShell brand={t("common.brand")} title={t("merchant.title")} subtitle={t("auth.tagline.merchant")}>
      {storeId ? <PendingView storeId={storeId} /> : <p>{t("merchant.orders.noStore")}</p>}
    </AuthShell>
  );
}
