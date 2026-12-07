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
    driverId: null,
    totals: { subtotal, deliveryFee: 1500, serviceFee: 0, discount: 0, total: subtotal + 1500 },
    paymentMethod: (["CASH", "CARD", "WALLET"] as const)[i % 3]!,
    refundedAmount: 0,
    note: null,
    items: [],
    estimatedReadyAt: null,
    cancelReason: null,
    createdAt: new Date(base - i * 7 * 60_000).toISOString(),
    deliveredAt: null,
  };
});

/** يحاكي GET /v1/admin/orders (ترقيم بالمؤشر، الأحدث أولًا). يُستخدم مع NEXT_PUBLIC_USE_MOCKS=1. */
export async function fetchMockOrders(q: { status?: OrderStatus; cursor?: string; limit: number }): Promise<CursorPage<OrderView>> {
  await new Promise((r) => setTimeout(r, 150));
  const filtered = q.status ? all.filter((o) => o.status === q.status) : all;
  const start = q.cursor ? filtered.findIndex((o) => o.id === q.cursor) + 1 : 0;
  const items = filtered.slice(start, start + q.limit);
  return { items, nextCursor: start + q.limit < filtered.length ? items[items.length - 1]!.id : null };
}
