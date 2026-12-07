import { NextResponse, type NextRequest } from "next/server";
import { decodeAccessToken, isExpired } from "../jwt";
import { ACCESS_COOKIE, REFRESH_COOKIE, useMocks } from "./config";
import { clearTokenCookies, refreshTokens, setTokenCookies } from "./tokens";

/**
 * يُستدعى من proxy.ts لكل صفحة: إن كان رمز الدخول منتهيًا أو قارب، ومعنا refresh token،
 * نجدده ونعيد توجيه نفس الصفحة بالكوكيز الجديدة (Server Components لا تستطيع كتابة الكوكيز).
 * يرجع null إن لم يلزم شيء.
 */
export async function refreshIfNeeded(req: NextRequest): Promise<NextResponse | null> {
  if (useMocks()) return null;
  const rt = req.cookies.get(REFRESH_COOKIE)?.value;
  if (!rt) return null;
  const claims = decodeAccessToken(req.cookies.get(ACCESS_COOKIE)?.value);
  if (claims && !isExpired(claims)) return null;

  const pair = await refreshTokens(rt).catch(() => null);
  const res = NextResponse.redirect(req.nextUrl, 307);
  if (pair) setTokenCookies(res, pair);
  else clearTokenCookies(res);
  return res;
}
