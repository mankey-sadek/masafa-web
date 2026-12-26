import type { Permission } from "@masafa/utils";

/** أقسام لوحة الإدارة حسب الخطة، مع الصلاحية المطلوبة لرؤية كل قسم. */
export const adminSections = [
  { key: "dashboard", href: "/", permission: "dashboard:read" },
  { key: "liveMap", href: "/live-map", permission: "tracking:read" },
  { key: "orders", href: "/orders", permission: "orders:read" },
  { key: "dispatch", href: "/dispatch", permission: "orders:read" },
  { key: "customers", href: "/customers", permission: "customers:read" },
  { key: "drivers", href: "/drivers", permission: "drivers:read" },
  { key: "merchants", href: "/merchants", permission: "merchants:read" },
  { key: "pricing", href: "/pricing", permission: "pricing:read" },
  { key: "zones", href: "/zones", permission: "zones:read" },
  { key: "marketing", href: "/marketing", permission: "marketing:read" },
  { key: "banners", href: "/banners", permission: "marketing:read" },
  { key: "ads", href: "/ads", permission: "marketing:read" },
  { key: "offers", href: "/offers", permission: "marketing:read" },
  { key: "finance", href: "/finance", permission: "finance:read" },
  { key: "support", href: "/support", permission: "support:read" },
  { key: "reports", href: "/reports", permission: "reports:read" },
  { key: "roles", href: "/roles", permission: "roles:read" },
  { key: "audit", href: "/audit", permission: "audit:read" },
  { key: "settings", href: "/settings", permission: "settings:read" },
] as const satisfies readonly { key: string; href: string; permission: Permission }[];

export type AdminSectionKey = (typeof adminSections)[number]["key"];
