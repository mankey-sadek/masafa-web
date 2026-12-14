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

/**
 * POST /v1/auth/refresh. يرجع null إن رُفض (الجلسة انتهت).
 * Single-flight: الصفحة بتبعت طلبات كتير في نفس اللحظة بنفس ms_rt. لو كل واحد جدّد لوحده،
 * auth بيشوف إعادة استخدام للـ refresh token (REFRESH_REUSED) ويلغي كل جلسات الحساب.
 * فطلب واحد بس يجدد لكل refresh token، والباقي (ومعاهم أي طلب يوصل خلال 30 ثانية بالكوكي القديمة) ياخد نفس النتيجة.
 */
const inflight = new Map<string, { at: number; pair: Promise<TokenPair | null> }>();
const REUSE_MS = 30_000;

export function refreshTokens(refreshToken: string): Promise<TokenPair | null> {
  const now = Date.now();
  for (const [k, v] of inflight) if (now - v.at > REUSE_MS) inflight.delete(k);
  const hit = inflight.get(refreshToken);
  if (hit) return hit.pair;
  const pair = doRefresh(refreshToken).catch(() => null);
  inflight.set(refreshToken, { at: now, pair });
  return pair;
}

async function doRefresh(refreshToken: string): Promise<TokenPair | null> {
  const res = await fetch(`${apiOrigin()}/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as TokenPair;
}
