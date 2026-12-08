import { setRequestLocale } from "next-intl/server";
import { TeamView } from "./team-view";

export default async function RolesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <TeamView />;
}
