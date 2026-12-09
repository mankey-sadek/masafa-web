import type { CursorPage, OrderStatus, OrderView } from "@masafa/api";

const statuses: OrderStatus[] = ["PENDING", "ACCEPTED", "READY", "ASSIGNED", "PICKED_UP", "DELIVERED", "CANCELLED"];
const base = Date.UTC(2026, 11, 6, 8, 0, 0);

const all: OrderView[] = Array.from({ length: 87 }, (_, i) => {
  const subtotal = 4000 + ((i * 1373) % 50000);
  return {
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    number: 10000 + i,
    status: statuses[i % statuses.length]!,
    storeId: `store-${(i % 4) + 1}`,
    customerId: `customer-${i + 1}`,
    driverId: i % 7 >= 3 && i % 7 <= 5 ? "driver-1" : null,
    totals: { subtotal, deliveryFee: 1500, serviceFee: 0, discount: 0, total: subtotal + 1500 },
    paymentMethod: (["CASH", "CARD", "WALLET"] as const)[i % 3]!,
    paymentId: i % 3 === 0 ? null : `pay-${i + 1}`,
    refundedAmount: 0,
    note: null,
    items: [],
    estimatedReadyAt: null,
    cancelReason: null,
    createdAt: new Date(base - i * 7 * 60_000).toISOString(),
    deliveredAt: null,
  };
});

/** يحاكي GET /v1/admin/orders (q = رقم الطلب، from/to تاريخ شامل، ترقيم بالمؤشر، الأحدث أولًا). يُستخدم مع NEXT_PUBLIC_USE_MOCKS=1. */
export interface OrdersQuery {
  status?: OrderStatus;
  q?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit: number;
}

export async function fetchMockOrders(q: OrdersQuery): Promise<CursorPage<OrderView>> {
  await new Promise((r) => setTimeout(r, 150));
  const day = (iso: string) => iso.slice(0, 10);
  const filtered = all.filter(
    (o) =>
      (!q.status || o.status === q.status) &&
      (!q.q || String(o.number) === q.q) &&
      (!q.from || day(o.createdAt) >= q.from) &&
      (!q.to || day(o.createdAt) <= q.to),
  );
  const start = q.cursor ? filtered.findIndex((o) => o.id === q.cursor) + 1 : 0;
  const items = filtered.slice(start, start + q.limit);
  return { items, nextCursor: start + q.limit < filtered.length ? items[items.length - 1]!.id : null };
}

export interface MockJob { id: string; number: number; status: string; customerId: string; customerName: string; driverId: string | null; driverName: string | null; total: number; createdAt: string }
const NAMES = ["هالة سمير", "مصطفى كمال", "نور الهدى", "طارق فؤاد", "ريم خالد", "عمرو جمال"];
const mk = (prefix: string, n0: number, statuses: string[], step: number) =>
  Array.from({ length: 30 }, (_, i): MockJob => ({
    id: `${prefix}-${i + 1}`,
    number: n0 + i,
    status: statuses[i % statuses.length]!,
    customerId: `customer-${i + 1}`,
    customerName: NAMES[i % NAMES.length]!,
    driverId: i % 3 ? "driver-1" : null,
    driverName: i % 3 ? "محمود سامي" : null,
    total: 4500 + ((i * 977) % 9000),
    createdAt: new Date(base - (i * step + 3) * 60_000).toISOString(),
  }));
const rides = mk("ride", 20000, ["REQUESTED", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"], 11);
const parcels = mk("parcel", 30000, ["CREATED", "ASSIGNED", "IN_TRANSIT", "DELIVERED", "CANCELLED"], 17);

/** يحاكي GET /v1/admin/rides و /v1/admin/parcels. */
export async function fetchMockJobs(kind: "rides" | "parcels", q: { status?: string; q?: string; cursor?: string; limit: number }): Promise<{ items: MockJob[]; nextCursor: string | null }> {
  await new Promise((r) => setTimeout(r, 150));
  const list = (kind === "rides" ? rides : parcels).filter((o) => (!q.status || o.status === q.status) && (!q.q || String(o.number) === q.q));
  const start = q.cursor ? list.findIndex((o) => o.id === q.cursor) + 1 : 0;
  const items = list.slice(start, start + q.limit);
  return { items, nextCursor: start + q.limit < list.length ? items[items.length - 1]!.id : null };
}
