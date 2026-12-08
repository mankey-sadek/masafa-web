import { refreshIfNeeded } from "@masafa/api/server";
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export default async function proxy(req: NextRequest) {
  // تجديد رمز الدخول المنتهي قبل وصول الطلب لـ Server Components
  return (await refreshIfNeeded(req)) ?? intl(req);
}

export const config = {
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
