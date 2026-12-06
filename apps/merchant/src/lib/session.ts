import type { SessionUser } from "@masafa/utils";

/**
 * مؤقت إلى أن تجهز خدمة auth: يرجع مالك متجر بكل صلاحيات المتجر.
 * لاحقًا: يقرأ رمز JWT من الكوكيز ويستدعي /auth/me (ويحمل storeId).
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  return { id: "dev-owner", role: "store_owner", permissions: ["*"] };
}
