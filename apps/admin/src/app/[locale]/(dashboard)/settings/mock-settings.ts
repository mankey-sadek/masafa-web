import type { PlatformSetting, SettingsResponse } from "./settings-view";

const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const now = new Date().toISOString();

let settings: PlatformSetting[] = [
  { key: "DELIVERY_COMMISSION_BPS", group: "FINANCE", type: "int", labelAr: "نسبة المنصة من رسوم التوصيل", value: 1000, default: 1000, editable: true, unit: "bps", min: 0, max: 5000, hint: "تسري على المهام التي تُسلَّم بعد الحفظ.", updatedAt: now, updatedBy: null },
  { key: "PAYOUT_MIN_AMOUNT", group: "FINANCE", type: "int", labelAr: "أقل مبلغ لطلب السحب", value: 10000, default: 10000, editable: true, unit: "piasters", min: 0, updatedAt: null, updatedBy: null },
  { key: "DRIVER_CASH_DEBT_LIMIT", group: "DRIVERS", type: "int", labelAr: "حد مديونية الكاش للمندوب", value: 200000, default: 200000, editable: true, unit: "piasters", min: 0, hint: "فوقه تتوقف مهام الكاش فقط.", updatedAt: null, updatedBy: null },
  { key: "SUPPORT_PHONE", group: "SUPPORT", type: "text", labelAr: "رقم الدعم", value: "+20225550000", default: "", editable: true, updatedAt: null, updatedBy: null },
  { key: "SUPPORT_WHATSAPP", group: "SUPPORT", type: "text", labelAr: "واتساب الدعم", value: "", default: "", editable: true, updatedAt: null, updatedBy: null },
  { key: "SUPPORT_EMAIL", group: "SUPPORT", type: "text", labelAr: "إيميل الدعم", value: "", default: "", editable: true, updatedAt: null, updatedBy: null },
  { key: "TERMS_URL", group: "LEGAL", type: "text", labelAr: "رابط الشروط والأحكام", value: "", default: "", editable: true, updatedAt: null, updatedBy: null },
  { key: "PRIVACY_URL", group: "LEGAL", type: "text", labelAr: "رابط سياسة الخصوصية", value: "", default: "", editable: true, updatedAt: null, updatedBy: null },
  { key: "DISPATCH_OFFER_TIMEOUT", group: "DISPATCH", type: "int", labelAr: "مهلة قبول المندوب للمهمة", value: 60, default: 60, editable: false, unit: "seconds", owner: "tracking", updatedAt: null, updatedBy: null },
  { key: "DISPATCH_RADII", group: "DISPATCH", type: "list", labelAr: "نطاقات البحث عن مندوب", value: [2000, 4000, 7000], default: [2000, 4000, 7000], editable: false, unit: "meters", owner: "tracking", updatedAt: null, updatedBy: null },
  { key: "DISPATCH_GIVE_UP", group: "DISPATCH", type: "int", labelAr: "الإلغاء لو مفيش مندوب بعد", value: 10, default: 10, editable: false, unit: "minutes", owner: "tracking", updatedAt: null, updatedBy: null },
  { key: "ERRAND_SHOPPING_FEE", group: "ORDERS", type: "int", labelAr: "رسم التسوق في «اتسوقلي»", value: 1500, default: 1500, editable: true, unit: "piasters", min: 0, updatedAt: null, updatedBy: null },
  { key: "ERRAND_GOODS_CAP", group: "ORDERS", type: "int", labelAr: "أقصى مبلغ مشتريات في «اتسوقلي»", value: 200000, default: 200000, editable: true, unit: "piasters", min: 0, hint: "المندوب يدفع المشتريات نقدًا حتى هذا المبلغ.", updatedAt: null, updatedBy: null },
  { key: "ERRAND_BILL_APPROVAL_BPS", group: "ORDERS", type: "int", labelAr: "زيادة الفاتورة التي تحتاج موافقة العميل", value: 2000, default: 2000, editable: true, unit: "bps", min: 0, max: 10000, updatedAt: null, updatedBy: null },
  { key: "SERVICE_FEE", group: "ORDERS", type: "int", labelAr: "رسوم خدمة المنصة على كل طلب", value: 500, default: 500, editable: true, unit: "piasters", min: 0, hint: "كلها للمنصة، ولا يأخذ المندوب منها.", updatedAt: null, updatedBy: null },
  { key: "BILL_FEE_FIXED", group: "ORDERS", type: "int", labelAr: "الرسم الثابت في «ادفعلي»", value: 1000, default: 1000, editable: true, unit: "piasters", min: 0, updatedAt: null, updatedBy: null },
  { key: "BILL_FEE_BPS", group: "ORDERS", type: "int", labelAr: "نسبة الرسم من الفاتورة في «ادفعلي»", value: 100, default: 100, editable: true, unit: "bps", min: 0, max: 10000, updatedAt: null, updatedBy: null },
  { key: "BILL_AMOUNT_CAP", group: "ORDERS", type: "int", labelAr: "أقصى مبلغ فاتورة في «ادفعلي»", value: 200000, default: 200000, editable: true, unit: "piasters", min: 0, hint: "المندوب يدفع الفاتورة من ماله حتى هذا المبلغ.", updatedAt: null, updatedBy: null },
  { key: "ACCOUNT_PURGE_AFTER", group: "ACCOUNTS", type: "int", labelAr: "مسح الحساب المحذوف بعد", value: 30, default: 30, editable: false, unit: "days", owner: "auth", updatedAt: null, updatedBy: null },
];

export const settingsMocks = {
  async list(): Promise<SettingsResponse> {
    await wait();
    return {
      settings,
      managedElsewhere: { zonesAndDeliveryFees: "/v1/admin/zones", fareRulesAndRideCancelFee: "/v1/admin/ride-fare-rules", parcelRates: "/v1/admin/parcel-rates", storeCommission: "/v1/admin/stores/{id}/commission", notificationTemplates: "/v1/admin/notification-templates" },
    };
  },
  async put(key: string, value: number | string): Promise<PlatformSetting> {
    await wait();
    const s = settings.find((x) => x.key === key);
    if (!s) throw Object.assign(new Error("SETTING_NOT_FOUND"), { status: 404, code: "SETTING_NOT_FOUND" });
    if (!s.editable) throw Object.assign(new Error("SETTING_NOT_EDITABLE"), { status: 409, code: "SETTING_NOT_EDITABLE" });
    if (typeof value === "number" && ((s.min !== undefined && value < s.min) || (s.max !== undefined && value > s.max)))
      throw Object.assign(new Error("INVALID_SETTING_VALUE"), { status: 400, code: "INVALID_SETTING_VALUE" });
    const next = { ...s, value, updatedAt: new Date().toISOString(), updatedBy: "mock-admin" };
    settings = settings.map((x) => (x.key === key ? next : x));
    return next;
  },
};
