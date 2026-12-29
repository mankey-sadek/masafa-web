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

export interface MockJob { id: string; number: number; status: string; customerId: string; customerName: string; driverId: string | null; driverName: string | null; total: number; createdAt: string; errand?: { storeName: string | null; totalToPay: number; billStatus: string }; bill?: { provider: string; total: number; settlement: BillDetail["bill"]["settlement"] } }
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
const STORES = ["هايبر وان", null, "كارفور سيتي ستارز", "صيدلية العزبي"];
const errands = mk("errand", 40000, ["ASSIGNED", "ASSIGNED", "IN_TRANSIT", "DELIVERED", "CANCELLED"], 23).map((j, i): MockJob => ({
  ...j,
  errand: { storeName: STORES[i % STORES.length]!, totalToPay: j.total + 9000 + ((i * 731) % 40000), billStatus: i % 5 === 1 ? "PENDING_APPROVAL" : i % 5 >= 2 && i % 5 <= 3 ? "APPROVED" : "NONE" },
}));

const PROVIDERS = ["شركة الكهرباء", "شركة المياه", "WE"];
const BILL_SETTLEMENTS = ["NONE", "NONE", "DISPUTED", "AWAITING", "NONE"] as const;
const bills = mk("bill", 50000, ["CREATED", "ASSIGNED", "DELIVERED", "DELIVERED", "CANCELLED"], 29).map((j, i): MockJob => ({
  ...j,
  driverId: i % 5 ? "driver-1" : null,
  driverName: i % 5 ? "محمود سامي" : null,
  bill: { provider: PROVIDERS[i % PROVIDERS.length]!, total: 31800, settlement: BILL_SETTLEMENTS[i % 5]! },
}));

/** يحاكي GET /v1/admin/rides و /v1/admin/parcels. */
export async function fetchMockJobs(kind: "rides" | "parcels" | "errands" | "bills", q: { status?: string; settlement?: string; q?: string; cursor?: string; limit: number; customerId?: string; driverId?: string }): Promise<{ items: MockJob[]; nextCursor: string | null }> {
  const r = await mockJobsRaw(kind, q);
  // زي الخادم: المشاوير فيها requestedAt مش createdAt
  return kind === "rides" ? { ...r, items: r.items.map(({ createdAt, ...j }) => ({ ...j, requestedAt: createdAt }) as unknown as MockJob) } : r;
}
async function mockJobsRaw(kind: "rides" | "parcels" | "errands" | "bills", q: { status?: string; settlement?: string; q?: string; cursor?: string; limit: number; customerId?: string; driverId?: string }): Promise<{ items: MockJob[]; nextCursor: string | null }> {
  await new Promise((r) => setTimeout(r, 150));
  const list = (kind === "rides" ? rides : kind === "errands" ? errands : kind === "bills" ? bills : parcels).filter((o) => (!q.settlement || o.bill?.settlement === q.settlement) && (!q.status || o.status === q.status) && (!q.q || String(o.number) === q.q));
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

/** يحاكي POST /v1/admin/orders/{id}/assign. */
export function mockAssign(id: string, driverId: string) {
  const o = all.find((x) => x.id === id);
  if (o) Object.assign(o, { status: "ASSIGNED", driverId });
}

/** يحاكي POST /v1/orders/{id}/cancel من الأدمن: قبل الاستلام بس. */
export async function mockCancelOrder(id: string): Promise<void> {
  const o = all.find((x) => x.id === id);
  if (!o || ["PICKED_UP", "DELIVERED", "CANCELLED", "REJECTED"].includes(o.status)) throw new ApiError(409, { statusCode: 409, code: "ORDER_CANCEL_NOT_ALLOWED", message: "لا يمكن إلغاء الطلب الآن" });
  o.status = "CANCELLED";
}

/** يحاكي GET /v1/parcels/{id} لطلب «اتسوقلي» (الأدمن يشوف الصور وتليفون العميل). */
export async function fetchMockErrand(id: string): Promise<ErrandDetail> {
  await new Promise((r) => setTimeout(r, 150));
  const j = errands.find((x) => x.id === id);
  if (!j) throw new ApiError(404, { code: "NOT_FOUND", message: "الطلب غير موجود" } as never);
  const i = errands.indexOf(j);
  const pending = j.errand!.billStatus === "PENDING_APPROVAL";
  const billed = j.errand!.billStatus !== "NONE";
  const at = (m: number) => new Date(new Date(j.createdAt).getTime() + m * 60_000).toISOString();
  return {
    id: j.id,
    number: j.number,
    kind: "ERRAND",
    status: j.status,
    fee: 5000,
    serviceFee: 500,
    senderId: j.customerId,
    senderPhone: "+201099000201",
    driverId: j.driverId,
    driver: j.driverId ? { id: j.driverId, name: j.driverName, phone: "+201199000101", rating: 4.9, vehicle: "دراجة نارية", plateNumber: "م ن ع 123" } : null,
    pickup: { location: { lat: 30.0301, lng: 31.4705 } },
    recipient: { name: j.customerName, phone: "+201099000201", location: { lat: 30.0131, lng: 31.4089 }, address: { text: "التجمع الخامس، شارع التسعين، عمارة 12" } },
    history: [
      { status: "CREATED", at: j.createdAt, by: "CUSTOMER", reason: null },
      ...(j.driverId ? [{ status: "ASSIGNED", at: at(2), by: "SYSTEM", reason: null }] : []),
      ...(j.status === "IN_TRANSIT" || j.status === "DELIVERED" ? [{ status: "IN_TRANSIT", at: at(28), by: "DRIVER", reason: null }] : []),
      ...(j.status === "DELIVERED" ? [{ status: "DELIVERED", at: at(45), by: "DRIVER", reason: null }] : []),
      ...(j.status === "CANCELLED" ? [{ status: "CANCELLED", at: at(6), by: "CUSTOMER", reason: "CUSTOMER_CANCELLED" }] : []),
    ],
    cancelReason: j.status === "CANCELLED" ? "CUSTOMER_CANCELLED" : null,
    createdAt: j.createdAt,
    errand: {
      storeName: j.errand!.storeName,
      storeLocation: j.errand!.storeName ? { lat: 30.0301, lng: 31.4705 } : null,
      note: i % 2 ? "لو اللبن مش موجود هات أي ماركة كاملة الدسم" : null,
      deliveryFee: 3000,
      shoppingFee: 1500,
      goodsExpected: 9000,
      goodsCap: 200000,
      approvalThresholdBps: 2000,
      goodsActual: billed ? (pending ? 12000 : 9400) : null,
      billStatus: j.errand!.billStatus as ErrandDetail["errand"]["billStatus"],
      billSubmittedAt: billed ? at(25) : null,
      totalToPay: (billed ? (pending ? 12000 : 9400) : 9000) + 5000,
      items: [
        { id: "e1", position: 0, name: "لبن جهينة 1 لتر", quantity: 2, expectedPrice: 2500, notes: "كامل الدسم", hasPhoto: true, status: billed ? "BOUGHT" : "PENDING", actualPrice: billed ? 5200 : null, substitute: null, decidedBy: null },
        { id: "e2", position: 1, name: "عيش فينو", quantity: 1, expectedPrice: 1000, notes: null, hasPhoto: false, status: billed ? "SUBSTITUTED" : "SUBSTITUTE_PROPOSED", actualPrice: billed ? 1200 : null, substitute: { name: "عيش بلدي", price: 1200, note: "الفينو خلص", hasPhoto: true, proposedAt: at(15) }, decidedBy: billed ? "CUSTOMER" : null },
        { id: "e3", position: 2, name: "جبنة رومي", quantity: 1, expectedPrice: 3000, notes: "ربع كيلو", hasPhoto: false, status: billed ? "BOUGHT" : "PENDING", actualPrice: billed ? (pending ? 5600 : 3000) : null, substitute: null, decidedBy: null },
      ],
    },
    errandPhotos: { receiptPhotoUrl: null, items: [] },
  };
}

export interface ErrandItemView {
  id: string;
  position: number;
  name: string;
  quantity: number;
  expectedPrice: number;
  notes: string | null;
  hasPhoto: boolean;
  status: "PENDING" | "BOUGHT" | "SUBSTITUTE_PROPOSED" | "SUBSTITUTED" | "REMOVED";
  actualPrice: number | null;
  substitute: { name: string; price: number; note: string | null; hasPhoto: boolean; proposedAt: string } | null;
  decidedBy: string | null;
}

/** شكل GET /v1/parcels/{id} لطلب kind = ERRAND (apps/parcels errandView + errandPhotos). */
export interface ErrandDetail {
  id: string;
  number: number;
  kind: "ERRAND";
  status: string;
  /** كل الرسوم، ومنها serviceFee (رسوم خدمة المنصة). */
  fee: number;
  serviceFee?: number;
  senderId: string;
  senderPhone?: string | null;
  driverId: string | null;
  driver: { id: string; name: string | null; phone: string | null; rating: number | null; vehicle: string | null; plateNumber: string | null } | null;
  pickup: { location: { lat: number; lng: number } };
  recipient: { name: string; phone: string; location: { lat: number; lng: number }; address: { text?: string } | Record<string, unknown> };
  history?: { status: string; at: string; by?: string; reason?: string | null }[];
  cancelReason: string | null;
  createdAt: string;
  errand: {
    storeName: string | null;
    storeLocation: { lat: number; lng: number } | null;
    note: string | null;
    deliveryFee: number;
    shoppingFee: number;
    goodsExpected: number;
    goodsCap: number | null;
    approvalThresholdBps: number | null;
    goodsActual: number | null;
    billStatus: "NONE" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
    billSubmittedAt: string | null;
    totalToPay: number;
    items: ErrandItemView[];
  };
  errandPhotos?: { receiptPhotoUrl: string | null; items: { itemId: string; photoUrl: string | null; substitutePhotoUrl: string | null }[] };
}

/** شكل GET /v1/parcels/{id} لطلب kind = BILL (apps/parcels billView + billPhotos). */
export interface BillDetail extends Omit<ErrandDetail, "kind" | "errand" | "errandPhotos"> {
  kind: "BILL";
  paymentMethod: "WALLET" | "CASH";
  bill: {
    type: "ELECTRICITY" | "WATER" | "GAS" | "INTERNET" | "LANDLINE" | "MOBILE" | "OTHER";
    provider: string;
    accountNumber: string;
    note: string | null;
    amount: number;
    amountCap: number;
    paidAmount: number | null;
    deliveryFee: number;
    /** نقدًا قبل الإيصال: التوصيل بالكيلومتر من منفذ السداد، حتى deliveryFeeMax. */
    deliveryFeeMax?: number;
    deliveryFeeFinal?: boolean;
    total: number;
    approvalStatus: "NONE" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
    requestedAmount: number | null;
    paidAt: string | null;
    settlement: "NONE" | "AWAITING" | "DISPUTED" | "PAID" | "REFUNDED";
    settledAt: string | null;
    disputeNote: string | null;
    resolutionNote: string | null;
    unpayableNote: string | null;
  };
  billPhotos?: { billPhotoUrl: string | null; receiptPhotoUrl: string | null };
}
export type BillOutcome = "PAY_COURIER" | "REFUND";

const billNotes = new Map<string, string>();

/** يحاكي GET /v1/parcels/{id} لطلب «ادفعلي». */
export async function fetchMockBill(id: string): Promise<BillDetail> {
  await new Promise((r) => setTimeout(r, 150));
  const j = bills.find((x) => x.id === id);
  if (!j) throw new ApiError(404, { code: "NOT_FOUND", message: "الطلب غير موجود" } as never);
  const at = (m: number) => new Date(new Date(j.createdAt).getTime() + m * 60_000).toISOString();
  const paid = j.status === "DELIVERED";
  const st = j.bill!.settlement;
  const done = st === "PAID" || st === "REFUNDED";
  return {
    id: j.id, number: j.number, kind: "BILL", status: j.status, fee: 1800, serviceFee: 500, paymentMethod: "WALLET",
    senderId: j.customerId, senderPhone: "+201099000201", driverId: j.driverId,
    driver: j.driverId ? { id: j.driverId, name: j.driverName, phone: "+201199000101", rating: 4.9, vehicle: "دراجة نارية", plateNumber: "م ن ع 123" } : null,
    pickup: { location: { lat: 30.0131, lng: 31.4089 } },
    recipient: { name: j.customerName, phone: "+201099000201", location: { lat: 30.0131, lng: 31.4089 }, address: { area: "التجمع الخامس" } },
    history: [
      { status: "CREATED", at: j.createdAt },
      ...(j.driverId ? [{ status: "ASSIGNED", at: at(2) }] : []),
      ...(paid ? [{ status: "PICKED_UP", at: at(18) }, { status: "DELIVERED", at: at(18) }] : []),
      ...(j.status === "CANCELLED" ? [{ status: "CANCELLED", at: at(9) }] : []),
    ],
    cancelReason: j.status === "CANCELLED" ? "BILL_WRONG_NUMBER" : null,
    createdAt: j.createdAt,
    bill: {
      type: "ELECTRICITY", provider: j.bill!.provider, accountNumber: "0123456789", note: null, amount: 30000, amountCap: 200000, paidAmount: paid ? 30000 : null, deliveryFee: 0, total: 31800,
      approvalStatus: "NONE", requestedAmount: null, paidAt: paid ? at(18) : null, settlement: st, settledAt: done ? at(60) : null,
      disputeNote: st === "DISPUTED" || billNotes.has(id) ? "الإيصال لرقم حساب آخر" : null, resolutionNote: billNotes.get(id) ?? null, unpayableNote: null,
    },
    billPhotos: { billPhotoUrl: null, receiptPhotoUrl: null },
  };
}

/** يحاكي POST /v1/admin/parcels/{id}/bill-resolution. */
export async function mockResolveBill(id: string, body: { outcome: BillOutcome; note: string }): Promise<BillDetail> {
  const j = bills.find((x) => x.id === id);
  if (j?.bill?.settlement !== "DISPUTED") throw new ApiError(409, { statusCode: 409, code: "NO_OPEN_DISPUTE", message: "لا يوجد بلاغ مفتوح على هذه الفاتورة" });
  j.bill.settlement = body.outcome === "REFUND" ? "REFUNDED" : "PAID";
  billNotes.set(id, body.note);
  return fetchMockBill(id);
}
