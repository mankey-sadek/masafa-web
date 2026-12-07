import { getSession, type DashboardSession } from "@masafa/api/server";

/** مستخدم وضع البيانات التجريبية (NEXT_PUBLIC_USE_MOCKS=1) */
const mockOwner: DashboardSession = { id: "mock-owner", role: "MERCHANT_OWNER", permissions: ["*"], storeIds: ["mock-store"] };

/** جلسة التاجر من رمز الدخول (MERCHANT_OWNER و MERCHANT_STAFF) ومعها storeIds. */
export function getSessionUser() {
  return getSession({ app: "MERCHANT" }, mockOwner);
}
