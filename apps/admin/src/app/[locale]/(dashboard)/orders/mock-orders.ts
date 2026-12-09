import { ApiError, type CursorPage, type OrderStatus, type OrderView } from "@masafa/api";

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
  customerId?: string;
  driverId?: string;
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
  // في الموك معرّفات العملاء مختلفة، فبنرجّع أول كام طلب كأنهم بتوع العميل
  if (q.customerId) return { items: filtered.slice(0, 3), nextCursor: null };
  if (q.driverId) return { items: filtered.filter((o) => o.driverId).slice(0, 4), nextCursor: null };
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
export async function fetchMockJobs(kind: "rides" | "parcels", q: { status?: string; q?: string; cursor?: string; limit: number; customerId?: string; driverId?: string }): Promise<{ items: MockJob[]; nextCursor: string | null }> {
  await new Promise((r) => setTimeout(r, 150));
  const list = (kind === "rides" ? rides : parcels).filter((o) => (!q.status || o.status === q.status) && (!q.q || String(o.number) === q.q));
  if (q.customerId || q.driverId) return { items: list.slice(0, 2), nextCursor: null };
  const start = q.cursor ? list.findIndex((o) => o.id === q.cursor) + 1 : 0;
  const items = list.slice(start, start + q.limit);
  return { items, nextCursor: start + q.limit < list.length ? items[items.length - 1]!.id : null };
}

export interface OrderDetail extends OrderView {
  history: { status: OrderStatus; at: string; by?: string; reason?: string | null }[];
  driver: { id: string; name: string | null; phone: string | null; rating: number | null; vehicle: string | null; vehicleColor?: string | null; plateNumber: string | null } | null;
  customerPhone?: string | null;
  commissionBps?: number;
  offer?: { code: string | null; type: string } | null;
  pickup?: { lat: number; lng: number };
  dropoff?: { lat: number; lng: number; address?: Record<string, unknown> };
  customerName?: string | null;
  storeName?: string | null;
  driverName?: string | null;
}

const FLOW: OrderStatus[] = ["PENDING", "ACCEPTED", "READY", "ASSIGNED", "PICKED_UP", "DELIVERED"];

/** يحاكي GET /v1/orders/{id} للأدمن: الطلب + history + بطاقة المندوب + تليفون العميل. */
export async function fetchMockOrderDetail(id: string): Promise<OrderDetail> {
  await new Promise((r) => setTimeout(r, 120));
  const o = all.find((x) => x.id === id);
  if (!o) throw Object.assign(new Error("NOT_FOUND"), { status: 404, code: "NOT_FOUND" });
  const t0 = new Date(o.createdAt).getTime();
  const upto = o.status === "CANCELLED" ? 1 : FLOW.indexOf(o.status);
  const history = FLOW.slice(0, upto + 1).map((status, i) => ({ status, at: new Date(t0 + [0, 1, 2, 12, 17, 34][i]! * 60_000).toISOString() }));
  if (o.status === "CANCELLED") history.push({ status: "CANCELLED", at: new Date(t0 + 3 * 60_000).toISOString() });
  const subtotal = o.totals.subtotal;
  return {
    ...o,
    items: o.items.length ? o.items : [
      { id: "i1", productId: "p1", name: "شاورما فراخ", nameEn: "Chicken shawarma", quantity: 2, unitPrice: Math.round(subtotal * 0.3), lineTotal: Math.round(subtotal * 0.6), note: "بدون بصل", unavailable: false, removed: false },
      { id: "i2", productId: "p2", name: "بطاطس كبيرة", nameEn: "Large fries", quantity: 1, unitPrice: subtotal - Math.round(subtotal * 0.6), lineTotal: subtotal - Math.round(subtotal * 0.6), note: null, unavailable: false, removed: false },
    ],
    estimatedReadyAt: o.status === "ACCEPTED" ? new Date(Date.now() - 20 * 60_000).toISOString() : o.estimatedReadyAt,
    history,
    driver: o.driverId ? { id: o.driverId, name: "أحمد حسن", phone: "+201022223333", rating: 4.8, vehicle: "Bajaj Boxer", plateNumber: "ط ب ع ١٢٣" } : null,
    customerPhone: "+201055556666",
    commissionBps: 1500,
    offer: o.number % 5 === 0 ? { code: "SEKKA20", type: "PERCENT" } : null,
    pickup: { lat: 30.0074, lng: 31.4913 },
    dropoff: { lat: 30.0161, lng: 31.4718, address: { label: "البيت", street: "شارع التسعين" } },
  };
}

/** يحاكي GET/POST /v1/admin/orders/{id}/notes (الأحدث أولًا). */
export interface OrderNote { id: string; authorId: string; text: string; createdAt: string }
const notes = new Map<string, OrderNote[]>();
export async function mockOrderNotes(id: string): Promise<{ items: OrderNote[] }> {
  await new Promise((r) => setTimeout(r, 80));
  if (!notes.has(id)) notes.set(id, [{ id: "n1", authorId: "mock-admin", text: "العميل اتصل يسأل عن التأخير، تم إبلاغه.", createdAt: new Date(Date.now() - 40 * 60_000).toISOString() }]);
  return { items: notes.get(id)! };
}
export async function mockAddOrderNote(id: string, text: string): Promise<OrderNote> {
  const n = { id: `n${Date.now()}`, authorId: "mock-admin", text, createdAt: new Date().toISOString() };
  notes.set(id, [n, ...(await mockOrderNotes(id)).items]);
  return n;
}
/** يحاكي POST /v1/admin/orders/{id}/reassign: ASSIGNED بس، يرجع READY من غير مندوب. */
export async function mockReassign(id: string): Promise<OrderView> {
  const o = all.find((x) => x.id === id);
  if (!o || o.status !== "ASSIGNED") throw new ApiError(409, { statusCode: 409, code: "INVALID_ORDER_STATE", message: "الطلب مش مع مندوب قبل الاستلام" });
  o.status = "READY";
  o.driverId = null;
  return o;
}
