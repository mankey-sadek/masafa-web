import { NextResponse, type NextRequest } from "next/server";
import { sessionFromClaims } from "../roles";
import type { TokenPair } from "../types";
import { decodeAccessToken as decode, isExpired } from "../jwt";
import { ACCESS_COOKIE, REFRESH_COOKIE, apiOrigin, type ServerApiConfig } from "./config";
import { clearTokenCookies, refreshTokens, setTokenCookies } from "./tokens";

async function forward(path: string, body: unknown, lang: string | null, token?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json", "Accept-Language": lang ?? "ar" };
  if (token) headers.authorization = `Bearer ${token}`;
  return fetch(`${apiOrigin()}/v1${path}`, { method: "POST", headers, body: JSON.stringify(body ?? {}), cache: "no-store" });
}

/**
 * معالجات /api/session/{otp,verify,logout}.
 * verify يحفظ الرموز في كوكيز httpOnly ويرفض الحساب إن لم يكن له دور هذه اللوحة.
 */
export function createSessionHandler(cfg: ServerApiConfig) {
  return async function POST(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
    const { action } = await ctx.params;
    const lang = req.headers.get("accept-language");

    if (action === "otp") {
      const { phone } = (await req.json()) as { phone?: string };
      const up = await forward("/auth/otp/send", { phone, app: cfg.app }, lang);
      return new NextResponse(up.body, { status: up.status, headers: { "content-type": "application/json" } });
    }

    if (action === "verify") {
      const { phone, code } = (await req.json()) as { phone?: string; code?: string };
      const up = await forward("/auth/otp/verify", { phone, code, app: cfg.app }, lang);
      if (!up.ok) return new NextResponse(up.body, { status: up.status, headers: { "content-type": "application/json" } });
      const pair = (await up.json()) as TokenPair;
      const claims = decode(pair.accessToken);
      if (!claims || !sessionFromClaims(claims, cfg.app)) {
        return NextResponse.json({ statusCode: 403, code: "ROLE_NOT_ALLOWED", message: "This account cannot use this dashboard" }, { status: 403 });
      }
      const res = NextResponse.json({ ok: true });
      setTokenCookies(res, pair);
      return res;
    }

    /**
     * رمز قصير العمر لاتصال WebSocket بخدمة التتبع: المتصفح لا يرسل ترويسة Authorization في WS،
     * والبروتوكول يقبل الرمز في أول رسالة auth. يُجدَّد هنا إن قارب الانتهاء.
     */
    if (action === "ws-token") {
      let token = req.cookies.get(ACCESS_COOKIE)?.value;
      let claims = token ? decode(token) : null;
      if (!claims || isExpired(claims, Date.now(), 120)) {
        const rt = req.cookies.get(REFRESH_COOKIE)?.value;
        const pair = rt ? await refreshTokens(rt) : null;
        if (!pair) return NextResponse.json({ statusCode: 401, code: "UNAUTHORIZED", message: "Session expired" }, { status: 401 });
        token = pair.accessToken;
        claims = decode(token);
        const res = NextResponse.json({ token, expiresAt: (claims?.exp ?? 0) * 1000 }, { headers: { "cache-control": "no-store" } });
        setTokenCookies(res, pair);
        return res;
      }
      return NextResponse.json({ token, expiresAt: claims.exp * 1000 }, { headers: { "cache-control": "no-store" } });
    }

    if (action === "logout") {
      const token = req.cookies.get(ACCESS_COOKIE)?.value;
      if (token) await forward("/auth/logout", {}, lang, token).catch(() => undefined);
      const res = new NextResponse(null, { status: 204 });
      clearTokenCookies(res);
      return res;
    }

    return NextResponse.json({ statusCode: 404, code: "NOT_FOUND", message: "Not found" }, { status: 404 });
  };
}
