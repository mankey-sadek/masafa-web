import { setRequestLocale } from "next-intl/server";
import { getSessionUser } from "@/lib/session";
import { SettingsView } from "./settings-view";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  // البيئة من عنوان الـ API: api-dev… = تطوير، staging = اختبار، غير ذلك = حقيقية.
  const origin = process.env.API_ORIGIN ?? "";
  const env = /[-.]dev\b|localhost|127\.0\.0\.1/.test(origin) ? "dev" : /staging|stg/.test(origin) ? "staging" : "live";
  return <SettingsView role={user?.role ?? ""} env={env} />;
}
