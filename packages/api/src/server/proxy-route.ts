import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, apiOrigin } from "./config";
import { clearTokenCookies, refreshTokens, setTokenCookies } from "./tokens";

const FORWARD_HEADERS = ["content-type", "accept", "accept-language", "idempotency-key"];

/**
 * معالج /api/v1/[...path]: يمرر طلب المتصفح للـ API ويضيف Authorization من الكوكي.
 * إن رجع 401 ومعنا refresh token: يجدد الرموز ويعيد المحاولة مرة واحدة.
 * مسارات auth/* لا تمر من هنا (لها معالجات session) حتى لا تصل الرموز للمتصفح،
 * ما عدا مسارات لا ترجع رموزًا: بيانات الحساب ورمز تأكيد العمليات الحساسة.
 */
const AUTH_ALLOWED = new Set(["GET auth/me", "POST auth/step-up/otp"]);

export async function proxyToApi(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (path[0] === "auth" && !AUTH_ALLOWED.has(`${req.method} ${path.join("/")}`)) return NextResponse.json({ statusCode: 404, code: "NOT_FOUND", message: "Not found" }, { status: 404 });

  const url = `${apiOrigin()}/v1/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const body = req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer();

  const send = (token: string | undefined) => {
    const headers = new Headers();
    for (const h of FORWARD_HEADERS) {
      const v = req.headers.get(h);
      if (v) headers.set(h, v);
    }
    if (token) headers.set("authorization", `Bearer ${token}`);
    return fetch(url, { method: req.method, headers, body, cache: "no-store" });
  };

  let upstream = await send(req.cookies.get(ACCESS_COOKIE)?.value);
  let refreshed: Awaited<ReturnType<typeof refreshTokens>> = null;
  const rt = req.cookies.get(REFRESH_COOKIE)?.value;
  if (upstream.status === 401 && rt) {
    refreshed = await refreshTokens(rt);
    if (refreshed) upstream = await send(refreshed.accessToken);
  }

  const res = new NextResponse(upstream.body, { status: upstream.status, headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" } });
  if (refreshed) setTokenCookies(res, refreshed);
  else if (upstream.status === 401) clearTokenCookies(res);
  return res;
}
