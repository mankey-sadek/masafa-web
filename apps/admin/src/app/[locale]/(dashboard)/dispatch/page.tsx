import { setRequestLocale } from "next-intl/server";
import { getSessionUser } from "@/lib/session";
import { DispatchView } from "./dispatch-view";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  return <DispatchView canEdit={user?.role === "ADMIN"} />;
}
