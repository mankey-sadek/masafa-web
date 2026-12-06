import type { SessionUser } from "@masafa/utils";

/**
 * مؤقت إلى أن تجهز خدمة auth: يرجع مستخدمًا بكل الصلاحيات.
 * لاحقًا: يقرأ رمز JWT من الكوكيز ويستدعي /auth/me.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  return { id: "dev-admin", role: "super_admin", permissions: ["*"] };
}
