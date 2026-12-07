import type { NextResponse } from "next/server";
import type { TokenPair } from "../types";
import { ACCESS_COOKIE, REFRESH_COOKIE, apiOrigin, cookieBase } from "./config";

/** يحفظ زوج الرموز في كوكيز httpOnly. */
export function setTokenCookies(res: NextResponse, pair: Pick<TokenPair, "accessToken" | "refreshToken" | "expiresInS">) {
  res.cookies.set(ACCESS_COOKIE, pair.accessToken, { ...cookieBase, maxAge: pair.expiresInS });
  res.cookies.set(REFRESH_COOKIE, pair.refreshToken, { ...cookieBase, maxAge: 30 * 24 * 3600 });
}

export function clearTokenCookies(res: NextResponse) {
  res.cookies.set(ACCESS_COOKIE, "", { ...cookieBase, maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { ...cookieBase, maxAge: 0 });
}

/** POST /v1/auth/refresh. يرجع null إن رُفض (الجلسة انتهت). */
export async function refreshTokens(refreshToken: string): Promise<TokenPair | null> {
  const res = await fetch(`${apiOrigin()}/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as TokenPair;
}
