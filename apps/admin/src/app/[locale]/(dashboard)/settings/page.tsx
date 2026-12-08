import { setRequestLocale } from "next-intl/server";
import { getSessionUser } from "@/lib/session";
import { SettingsView } from "./settings-view";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  return <SettingsView role={user?.role ?? ""} />;
}
