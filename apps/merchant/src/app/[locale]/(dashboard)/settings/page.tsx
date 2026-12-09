import { setRequestLocale } from "next-intl/server";
import { getCurrentStore } from "@/lib/session";
import { SettingsView } from "./settings-view";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user, storeId } = await getCurrentStore();
  return <SettingsView storeId={storeId} isOwner={user?.role === "MERCHANT_OWNER"} />;
}
