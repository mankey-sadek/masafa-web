import type { OrderStatus } from "./schema";

export type { Me, OrderStatus, Paths, TokenPair } from "./schema";

export const ORDER_STATUSES = [
  "AWAITING_PAYMENT",
  "PENDING",
  "ACCEPTED",
  "ITEM_UNAVAILABLE",
  "REJECTED",
  "READY",
  "ASSIGNED",
  "PICKED_UP",
  "DELIVERED",
  "CANCELLED",
] as const satisfies readonly OrderStatus[];

export type Role = "CUSTOMER" | "DRIVER" | "MERCHANT_OWNER" | "MERCHANT_STAFF" | "ADMIN" | "SUPPORT";
export type AppKind = "ADMIN" | "MERCHANT";

/** صفحة بترقيم المؤشر (cursor) كما ترجعها قوائم الخدمات. */
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

/**
 * الحقول التي تستخدمها اللوحتان من مخطط Order في orders.yaml (OrderPage.items).
 * المخطط المولّد يجعل كل الحقول اختيارية، فهذا النوع يثبت ما يضمنه الخادم.
 */
export interface OrderView {
  id: string;
  number: number;
  status: OrderStatus;
  storeId: string;
  customerId: string;
  driverId: string | null;
  totals: { subtotal: number; deliveryFee: number; serviceFee: number; discount: number; total: number };
  paymentMethod: "CASH" | "CARD" | "WALLET";
  refundedAmount: number;
  note: string | null;
  items: {
    id: string;
    productId: string;
    name: string;
    nameEn: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    note: string | null;
    unavailable: boolean;
    removed: boolean;
  }[];
  estimatedReadyAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  deliveredAt: string | null;
}

export type RejectReason = "OUT_OF_STOCK" | "TOO_BUSY" | "CLOSED" | "OTHER";

export interface ApiErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}
