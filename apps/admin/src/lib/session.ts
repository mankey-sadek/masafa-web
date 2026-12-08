import { getSession, type DashboardSession } from "@masafa/api/server";

/** مستخدم وضع البيانات التجريبية (NEXT_PUBLIC_USE_MOCKS=1) */
const mockAdmin: DashboardSession = { id: "mock-admin", role: "ADMIN", permissions: ["*"], storeIds: [] };

/** جلسة الإدارة من رمز الدخول (أدوار ADMIN و SUPPORT فقط). */
export function getSessionUser() {
  return getSession({ app: "ADMIN" }, mockAdmin);
}
