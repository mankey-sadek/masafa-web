import { setRequestLocale } from "next-intl/server";
import { getSessionUser } from "@/lib/session";
import { SupportView } from "./support-view";

export default async function SupportPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  return <SupportView selfId={user?.id ?? ""} />;
}
