import { getSupportContact } from "@masafa/api/server";
import { AuthShell } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LoginForm } from "./login-form";

/** التصميم W02: نموذج الدخول بجوار لوحة العلامة السوداء. */
export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const support = await getSupportContact();
  return (
    <AuthShell brand={t("common.brand")} title={t("merchant.title")} subtitle={t("auth.tagline.merchant")}>
      <LoginForm support={support} />
      <p className="mt-5 text-center text-[13px]">
        <Link href="/login" locale={locale === "ar" ? "en" : "ar"} className="font-semibold text-muted underline underline-offset-4">{locale === "ar" ? "English" : "العربية"}</Link>
      </p>
    </AuthShell>
  );
}
