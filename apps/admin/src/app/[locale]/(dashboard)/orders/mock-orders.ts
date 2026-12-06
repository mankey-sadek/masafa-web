import type { Page, PageQuery } from "@/lib/api";

export interface AdminOrder {
  id: string;
  code: string;
  merchant: string;
  customer: string;
  status: "new" | "preparing" | "delivering" | "delivered" | "cancelled";
  totalPiasters: number;
  createdAt: string;
}

const statuses: AdminOrder["status"][] = ["new", "preparing", "delivering", "delivered", "cancelled"];
const merchants = ["مطعم الشامي", "صيدلية النور", "بقالة الخير", "كافيه السكة"];
const base = Date.UTC(2026, 11, 6, 8, 0, 0);

const all: AdminOrder[] = Array.from({ length: 87 }, (_, i) => ({
  id: `ord_${i + 1}`,
  code: `MS-${String(10000 + i)}`,
  merchant: merchants[i % merchants.length]!,
  customer: `عميل ${i + 1}`,
  status: statuses[i % statuses.length]!,
  totalPiasters: 4500 + ((i * 1373) % 50000),
  createdAt: new Date(base - i * 7 * 60_000).toISOString(),
}));

/**
 * بيانات تجريبية تحاكي ترقيم وفرز الخادم (GET /admin/orders?page&pageSize&sort).
 * تُحذف عند ربط واجهة orders الحقيقية.
 */
export async function fetchOrders({ page, pageSize, sort }: PageQuery): Promise<Page<AdminOrder>> {
  await new Promise((r) => setTimeout(r, 250));
  const [field, dir] = (sort ?? "createdAt:desc").split(":") as [keyof AdminOrder, "asc" | "desc"];
  const sorted = [...all].sort((a, b) => (a[field] < b[field] ? -1 : a[field] > b[field] ? 1 : 0) * (dir === "desc" ? -1 : 1));
  const start = (page - 1) * pageSize;
  return { items: sorted.slice(start, start + pageSize), total: all.length, page, pageSize };
}
