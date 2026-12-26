import type { FareRuleInput, OrderStatus } from "./schema";

export type {
  AdCampaign,
  AdPlacement,
  AdPlacementKey,
  Banner,
  BannerInput,
  BannerPlacement,
  Offer,
  OfferInput,
  OfferType,
  Campaign,
  DayPoint,
  DriverReport,
  FareRuleInput,
  PeakWindow,
  PeakWindowPatch,
  Me,
  OrderStatus,
  Paths,
  ServiceKpi,
  StoreInput,
  StoreReport,
  Template,
  TokenPair,
  ZoneInput,
} from "./schema";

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
  /** الدفعة الإلكترونية للاسترداد (POST /payments/{paymentId}/refund)؛ null للكاش. قد تغيب عند خادم أقدم. */
  paymentId?: string | null;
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
    /** الإضافات المختارة (مثل «جبنة شيدر»)، priceDelta بالقروش. */
    options?: OrderItemOption[];
    note: string | null;
    unavailable: boolean;
    removed: boolean;
  }[];
  estimatedReadyAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  deliveredAt: string | null;
  /** المتجر داس «أوشك على الجاهزية» ثم «جاهز». المندوب بيتحدد قبل الجاهزية، فالطلب ممكن يبقى ASSIGNED ولسه بيتحضّر. */
  almostReadyAt?: string | null;
  readyAt?: string | null;
  /** آخر وقت لقرار العميل لما صنف يبقى غير متوفر (ITEM_UNAVAILABLE). */
  decisionDeadline?: string | null;
  /** المتجر المفروض يقبل قبل الوقت ده (PENDING فقط، وصول الطلب + دقيقتين). مفيش إلغاء تلقائي عند الصفر. */
  acceptBy?: string | null;
  /** عمولة المنصة على المجموع قبل الخصم. */
  commissionBps?: number;
}

export type RejectReason = "OUT_OF_STOCK" | "TOO_BUSY" | "CLOSED" | "OTHER";

export interface ApiErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export type VehicleType = "ECONOMY_CAR" | "PREMIUM_CAR" | "MOTORCYCLE";
export type ParcelSize = "SMALL" | "MEDIUM" | "LARGE";

/** قاعدة تسعير مشوار كما ترجعها GET /admin/fare-rules */
export interface FareRule extends Required<Omit<FareRuleInput, "validFrom">> {
  id: string;
  validFrom: string;
  validTo: string | null;
}

/** سعر حجم طرد كما ترجعه GET /admin/parcel-rates */
export interface ParcelRate {
  size: ParcelSize;
  baseFee: number;
  perKm: number;
  minimumFee: number;
  updatedAt: string;
}

/** منطقة كما ترجعها GET /admin/zones */
export interface ZoneSummary {
  id: string;
  nameAr: string;
  nameEn: string;
  isActive?: boolean;
  deliveryBaseFee?: number;
  deliveryPerKm?: number;
  boundary?: { type: string; coordinates: unknown };
}

/**
 * لون شارة كل حالة طلب، موحد بين الويب والموبايل (design/handoff-gaps.md القسم 5).
 */
export const ORDER_STATUS_TONE = {
  AWAITING_PAYMENT: "info",
  PENDING: "info",
  ACCEPTED: "warning",
  READY: "success",
  ASSIGNED: "brand",
  PICKED_UP: "brand",
  DELIVERED: "success",
  CANCELLED: "danger",
  REJECTED: "danger",
  ITEM_UNAVAILABLE: "danger",
} as const satisfies Record<OrderStatus, "info" | "warning" | "success" | "brand" | "danger">;

export type DriverStatus = "PENDING_DOCUMENTS" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED";
export type DocumentType = "NATIONAL_ID_FRONT" | "NATIONAL_ID_BACK" | "DRIVING_LICENSE" | "VEHICLE_LICENSE" | "CRIMINAL_RECORD" | "PERSONAL_PHOTO";

/** مندوب كما ترجعه GET /admin/drivers (دالة view في users/drivers.service.ts) */
export interface AdminDriver {
  id: string;
  fullName: string | null;
  phone: string;
  status: DriverStatus;
  serviceTypes: string[];
  rating: number;
  cashDebtLimit?: number;
  rejectionReason: string | null;
  vehicle: { type?: string; make?: string; model?: string; color?: string; plateNumber?: string } | null;
  documents: AdminDriverDocument[];
  missingDocuments: DocumentType[];
  /** حالة كل تطبيق (الدليفري والسائق): المركبة، جاهز للتشغيل، المستندات الناقصة (users PR 67). */
  apps?: Partial<Record<DriverApp, AdminDriverApp>>;
  /** سائق معتمد أضاف مركبة/مستندًا لتطبيق تاني ومستني المراجعة. */
  hasPendingDocuments?: boolean;
}

export type DriverApp = "DELIVERY" | "RIDE";
export interface AdminDriverApp {
  vehicle: { type?: string; make?: string; model?: string; color?: string; plateNumber?: string } | null;
  ready: boolean;
  missingDocuments: DocumentType[];
  services: string[];
}

/** /admin/drivers يرجع nextCursor داخل page (يختلف عن باقي القوائم) */
export interface AdminDriverDocument {
  id: string;
  type: DocumentType;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  /** مستند المركبة يخص تطبيقًا؛ المستندات الشخصية null */
  app?: DriverApp | null;
  expiresOn?: string | null;
  createdAt?: string;
  /** رابط عرض مؤقت (5 دقائق) */
  url?: string;
}

/** GET /admin/drivers/{id}: الملف + سجل كل المستندات المرفوعة */
export interface AdminDriverDetail extends AdminDriver {
  documentHistory: AdminDriverDocument[];
  urlExpiresInS?: number;
}

/** users PR 22 نقل nextCursor للمستوى الأعلى؛ page.nextCursor للتوافق مع النسخة الأقدم. */
export interface AdminDriversPage {
  items: AdminDriver[];
  nextCursor?: string | null;
  page?: { nextCursor: string | null };
}

export interface AdminCustomer {
  id: string;
  fullName: string | null;
  phone: string;
  email: string | null;
  locale: string;
  rating: number;
  createdAt: string;
}
export interface AdminCustomerDetail extends AdminCustomer {
  addresses: { id: string; label: string; area: string; street?: string | null; building?: string | null; floor?: string | null; apartment?: string | null; isDefault?: boolean }[];
}

export interface OrderItemOption { groupId?: string; optionId?: string; nameAr: string; nameEn?: string | null; priceDelta?: number }

/** أسماء إضافات الصنف بلغة الواجهة، مفصولة بفاصلة: «جبنة شيدر، صوص حار». */
export function itemOptionsText(item: { options?: OrderItemOption[] | null }, locale: string): string {
  return (item.options ?? []).map((o) => (locale === "en" && o.nameEn ? o.nameEn : o.nameAr)).filter(Boolean).join(locale === "en" ? ", " : "، ");
}
