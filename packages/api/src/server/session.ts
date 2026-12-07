import { cookies } from "next/headers";
import { decodeAccessToken, isExpired } from "../jwt";
import { sessionFromClaims } from "../roles";
import { ACCESS_COOKIE, useMocks, type ServerApiConfig } from "./config";

export type DashboardSession = NonNullable<ReturnType<typeof sessionFromClaims>>;

/**
 * جلسة المستخدم في Server Components. التجديد يتم في proxy.ts قبل الوصول هنا،
 * فإن كان الرمز منتهيًا هنا فالجلسة انتهت فعلًا.
 */
export async function getSession(cfg: ServerApiConfig, mockUser: DashboardSession): Promise<DashboardSession | null> {
  if (useMocks()) return mockUser;
  const claims = decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value);
  if (!claims || isExpired(claims, Date.now(), 0)) return null;
  return sessionFromClaims(claims, cfg.app);
}
