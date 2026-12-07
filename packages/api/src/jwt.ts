import type { Role } from "./types";

/** محتوى رمز الدخول الصادر من auth (ES256). */
export interface AccessClaims {
  sub: string;
  sid: string;
  roles: Role[];
  storeIds?: string[];
  exp: number;
  iat?: number;
}

function base64UrlDecode(input: string): string {
  const b64 = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(input.length / 4) * 4, "=");
  if (typeof atob === "function") {
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(b64, "base64").toString("utf8");
}

/**
 * يقرأ محتوى الرمز بدون التحقق من التوقيع.
 * هذا مقصود: الواجهة تستخدمه لإخفاء ما لا يملكه المستخدم فقط، والخادم يتحقق من التوقيع في كل طلب.
 */
export function decodeAccessToken(token: string | undefined | null): AccessClaims | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const claims = JSON.parse(base64UrlDecode(parts[1])) as Partial<AccessClaims>;
    if (typeof claims.sub !== "string" || typeof claims.exp !== "number" || !Array.isArray(claims.roles)) return null;
    return claims as AccessClaims;
  } catch {
    return null;
  }
}

/** صحيح إن انتهى الرمز أو سينتهي خلال skewS ثانية. */
export function isExpired(claims: Pick<AccessClaims, "exp">, nowMs = Date.now(), skewS = 30): boolean {
  return claims.exp * 1000 <= nowMs + skewS * 1000;
}
