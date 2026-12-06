import { Card, EmptyState } from "@masafa/ui";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { adminSections } from "@/components/nav";

/** صفحة مؤقتة لكل قسم لم يُبنَ بعد، حتى تعمل كل روابط القائمة من اليوم الأول. */
export default async function SectionPlaceholder({ params }: { params: Promise<{ locale: string; section: string }> }) {
  const { locale, section } = await params;
  setRequestLocale(locale);
  const match = adminSections.find((s) => s.href === `/${section}`);
  if (!match) notFound();
  const t = await getTranslations();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t(`admin.nav.${match.key}`)}</h1>
      <Card>
        <EmptyState title={t("common.comingSoon")} />
      </Card>
    </div>
  );
}
