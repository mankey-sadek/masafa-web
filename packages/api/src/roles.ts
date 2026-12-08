import type { Permission, SessionUser } from "@masafa/utils";
import type { AccessClaims } from "./jwt";
import type { AppKind, Role } from "./types";

/** الأدوار المسموح لها بدخول كل لوحة (تطابق otp.service.ts في auth). */
export const APP_ROLES: Record<AppKind, Role[]> = {
  ADMIN: ["ADMIN", "SUPPORT"],
  MERCHANT: ["MERCHANT_OWNER", "MERCHANT_STAFF"],
};

/**
 * الخادم يعطي أدوارًا فقط، فنحوّلها لصلاحيات الواجهة هنا.
 * إخفاء فقط: الخادم يفحص الأدوار في كل مسار.
 */
const ROLE_PERMISSIONS: Partial<Record<Role, Permission[]>> = {
  ADMIN: ["*"],
  SUPPORT: ["dashboard:read", "tracking:read", "orders:read", "customers:read", "drivers:read", "merchants:read", "support:*"],
  MERCHANT_OWNER: ["*"],
  MERCHANT_STAFF: ["store_orders:*", "menu:read", "store:read"],
};

export function sessionFromClaims(claims: AccessClaims, app: AppKind): (SessionUser & { storeIds: string[] }) | null {
  const roles = claims.roles.filter((r) => APP_ROLES[app].includes(r));
  if (roles.length === 0) return null;
  const permissions = [...new Set(roles.flatMap((r) => ROLE_PERMISSIONS[r] ?? []))];
  return { id: claims.sub, role: roles[0]!, permissions, storeIds: claims.storeIds ?? [] };
}
