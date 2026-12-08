import type { Permission } from "@masafa/utils";

/** أقسام لوحة التاجر حسب الخطة. "/" هي شاشة الطلبات لأنها شاشة العمل اليومية. */
export const merchantSections = [
  { key: "orders", href: "/", permission: "store_orders:read" },
  { key: "menu", href: "/menu", permission: "menu:read" },
  { key: "store", href: "/store", permission: "store:read" },
  { key: "promotions", href: "/promotions", permission: "menu:read" },
  { key: "staff", href: "/staff", permission: "staff:read" },
  { key: "reports", href: "/reports", permission: "store_reports:read" },
  { key: "statement", href: "/statement", permission: "statement:read" },
] as const satisfies readonly { key: string; href: string; permission: Permission }[];
