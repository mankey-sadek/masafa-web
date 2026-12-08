import { getSession, type DashboardSession } from "@masafa/api/server";
import { cookies } from "next/headers";

/** مستخدم وضع البيانات التجريبية (NEXT_PUBLIC_USE_MOCKS=1): مالك لمتجرين لتجربة المحوّل. */
const mockOwner: DashboardSession = { id: "mock-owner", role: "MERCHANT_OWNER", permissions: ["*"], storeIds: ["mock-store", "mock-store-2"] };

/** كوكي المتجر المختار (ليس سرًا؛ الخادم يتحقق من الصلاحية على كل طلب). */
export const STORE_COOKIE = "ms_store";

/** جلسة التاجر من رمز الدخول (MERCHANT_OWNER و MERCHANT_STAFF) ومعها storeIds. */
export function getSessionUser() {
  return getSession({ app: "MERCHANT" }, mockOwner);
}

/** المتجر الحالي: المختار في المحوّل إن كان من متاجر الحساب، وإلا أول متجر. */
export async function getCurrentStore() {
  const user = await getSessionUser();
  const picked = (await cookies()).get(STORE_COOKIE)?.value;
  const storeId = user && (picked && user.storeIds.includes(picked) ? picked : user.storeIds[0]);
  return { user, storeId: storeId || undefined };
}
