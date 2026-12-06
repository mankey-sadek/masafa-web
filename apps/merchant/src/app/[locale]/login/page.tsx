import { Card } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LoginForm } from "./login-form";

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg p-4">
      <Card className="w-full max-w-sm p-6">
        <p className="mb-1 text-label font-semibold text-link">{t("merchant.title")}</p>
        <h1 className="mb-6 text-h1 font-bold">{t("auth.title")}</h1>
        <LoginForm />
      </Card>
    </main>
  );
}
