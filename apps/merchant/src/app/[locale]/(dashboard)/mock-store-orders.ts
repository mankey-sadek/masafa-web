import type { CursorPage, OrderStatus, OrderView, RejectReason } from "@masafa/api";

/** الصنف الأول بإضافة «جبنة شيدر» زي اللي بيرجع من الـ API. */
function withOptions(o: OrderView): OrderView {
  return { ...o, items: o.items.map((i, n) => (n === 0 ? { ...i, options: [{ groupId: "g1", optionId: "o1", nameAr: "جبنة شيدر", nameEn: "Cheddar", priceDelta: 500 }] } : i)) };
}

function order(n: number, status: OrderStatus, items: [string, number, number][], minutesAgo: number): OrderView {
  const lines = items.map(([name, quantity, unitPrice], i) => ({
    id: `item-${n}-${i}`,
    productId: `p-${i}`,
    name,
    nameEn: null,
    quantity,
    unitPrice,
    lineTotal: quantity * unitPrice,
    note: null,
    unavailable: false,
    removed: false,
  }));
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  return {
    id: `mock-${n}`,
    number: n,
    status,
    storeId: "mock-store",
    customerId: "mock-customer",
    driverId: null,
    totals: { subtotal, deliveryFee: 1500, serviceFee: 0, discount: 0, total: subtotal + 1500 },
    paymentMethod: "CASH",
    refundedAmount: 0,
    note: null,
    items: lines,
    estimatedReadyAt: null,
    cancelReason: null,
    createdAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    deliveredAt: null,
  };
}

// بيانات وضع NEXT_PUBLIC_USE_MOCKS=1 (في ذاكرة المتصفح)
let orders: OrderView[] = [
  { ...withOptions(order(20431, "PENDING", [["شاورما فراخ", 2, 6500], ["بطاطس", 1, 3000]], 1)), note: "من غير شطة لو سمحت", acceptBy: new Date(Date.now() + 4 * 60_000).toISOString(), commissionBps: 1500 } as OrderView,
  order(20428, "ACCEPTED", [["وجبة عائلية", 1, 40500]], 9),
  order(20425, "READY", [["عصير مانجو", 3, 2500]], 16),
];

const wait = () => new Promise((r) => setTimeout(r, 120));
const set = (id: string, patch: Partial<OrderView>) => {
  orders = orders.map((o) => (o.id === id ? { ...o, ...patch } : o));
};

export const mockStoreOrders = {
  async list(): Promise<CursorPage<OrderView>> {
    await wait();
    return { items: orders, nextCursor: null };
  },
  async accept(id: string, prepMinutes: number) {
    await wait();
    set(id, { status: "ACCEPTED", estimatedReadyAt: new Date(Date.now() + prepMinutes * 60_000).toISOString() });
  },
  async reject(id: string, _reason: RejectReason) {
    await wait();
    set(id, { status: "REJECTED" });
  },
  async unavailable(id: string, _itemIds: string[]) {
    await wait();
    set(id, { status: "ITEM_UNAVAILABLE" });
  },
  async almostReady(id: string) {
    await wait();
    set(id, { almostReadyAt: new Date().toISOString() });
  },
  async ready(id: string) {
    await wait();
    set(id, { status: "READY" });
  },
};
