import type { Campaign, CursorPage, DayPoint, DriverReport, FareRule, FareRuleInput, ParcelRate, ParcelSize, ServiceKpi, StoreReport, Template, ZoneInput, ZoneSummary } from "@masafa/api";
import { addDays } from "@masafa/utils";

/** بيانات وضع NEXT_PUBLIC_USE_MOCKS=1 لكل شاشات الإدارة (في ذاكرة المتصفح). */
const wait = () => new Promise((r) => setTimeout(r, 120));

const kpi = (count: number, gmv: number): ServiceKpi => ({
  count,
  completed: Math.round(count * 0.9),
  cancelled: Math.round(count * 0.1),
  cancellationRate: 0.1,
  gmv,
  commission: Math.round(gmv * 0.12),
  avgDeliveryMinutes: 27,
});

export const mockZones: ZoneSummary[] = [
  { id: "00000000-0000-4000-8000-00000000z001", nameAr: "التجمع الخامس", nameEn: "Fifth Settlement", isActive: true, deliveryBaseFee: 1500, deliveryPerKm: 300, boundary: { type: "Polygon", coordinates: [[[31.425, 30.045], [31.478, 30.048], [31.485, 30.006], [31.43, 30.0], [31.425, 30.045]]] } } as unknown as ZoneSummary,
  { id: "00000000-0000-4000-8000-00000000z002", nameAr: "الرحاب", nameEn: "Rehab", isActive: false, deliveryBaseFee: 2000, deliveryPerKm: 400, boundary: { type: "Polygon", coordinates: [[[31.478, 30.048], [31.505, 30.04], [31.5, 30.012], [31.485, 30.006], [31.478, 30.048]]] } } as unknown as ZoneSummary,
];

let fareRules: FareRule[] = [
  {
    id: "rule-1",
    vehicleType: "ECONOMY_CAR",
    zoneId: mockZones[0]!.id,
    baseFare: 1500,
    perKm: 600,
    perMinute: 100,
    minimumFare: 3000,
    bookingFee: 0,
    cancellationFee: 1000,
    commissionBps: 1500,
    surgeMultiplierBps: 10000,
    validFrom: "2026-12-01T00:00:00.000Z",
    validTo: null,
  },
];

let parcelRates: ParcelRate[] = [
  { size: "SMALL", baseFee: 2000, perKm: 300, minimumFee: 2500, updatedAt: "2026-12-07T10:00:00.000Z" },
  { size: "MEDIUM", baseFee: 3000, perKm: 400, minimumFee: 3500, updatedAt: "2026-12-07T10:00:00.000Z" },
];

let templates: Template[] = [
  { key: "order.accepted.customer", channel: "PUSH", titleAr: "تم قبول طلبك", titleEn: "Order accepted", bodyAr: "طلبك رقم {number} قيد التحضير، جاهز خلال {minutes} دقيقة", bodyEn: "Order {number} is being prepared, ready in {minutes} min", isActive: true },
  { key: "order.delivered.customer", channel: "PUSH", titleAr: "تم التوصيل", titleEn: "Delivered", bodyAr: "وصل طلبك رقم {number}. بالهنا والشفا!", bodyEn: "Order {number} was delivered. Enjoy!", isActive: true },
];

let campaigns: Campaign[] = [
  { id: "c1", title: "خصم نهاية الأسبوع", body: "توصيل مجاني على كل الطلبات يوم الجمعة", audience: { app: "CUSTOMER" }, scheduledAt: null, sentAt: "2026-12-05T12:00:00.000Z", stats: { recipients: 1240 }, createdAt: "2026-12-05T12:00:00.000Z" },
];

export const adminMocks = {
  async dashboard(from: string, to: string) {
    await wait();
    const series: DayPoint[] = [];
    for (let d = from, i = 0; d <= to && i < 366; d = addDays(d, 1), i++) series.push({ day: d, count: 120 + ((i * 37) % 60), gmv: 1_800_000 + ((i * 271_000) % 900_000) });
    const hourly = from === to ? Array.from({ length: 24 }, (_, h) => ({ hour: h, count: h < 8 ? 2 + h : Math.round(20 + 30 * Math.sin(((h - 8) / 15) * Math.PI)), orders: h < 8 ? 1 + h : Math.round(15 + 22 * Math.sin(((h - 8) / 15) * Math.PI)), completed: 0, gmv: 0 })) : undefined;
    return { orders: kpi(1284, 18_457_050), rides: kpi(342, 4_120_000), parcels: kpi(96, 1_150_000), activeDriversNow: 57, series, hourly, driverRatingAvg: 4.78, driverRatingCount: 1320 };
  },
  async stores(): Promise<CursorPage<StoreReport>> {
    await wait();
    return {
      items: [
        { storeId: "5b1c0e2a-0000-4000-8000-000000000001", orders: 412, completed: 390, cancelled: 22, cancellationRate: 0.053, sales: 6_120_000, discounts: 120_000, commission: 734_400, net: 5_385_600, avgPrepMinutes: 14 },
        { storeId: "5b1c0e2a-0000-4000-8000-000000000003", orders: 87, completed: 80, cancelled: 7, cancellationRate: 0.08, sales: 940_000, discounts: 0, commission: 94_000, net: 846_000, avgPrepMinutes: 7 },
        { storeId: "store-2", orders: 201, completed: 188, cancelled: 13, cancellationRate: 0.065, sales: 2_840_000, discounts: 0, commission: 340_800, net: 2_499_200, avgPrepMinutes: 9 },
      ],
      nextCursor: null,
    };
  },
  async drivers(): Promise<CursorPage<DriverReport>> {
    await wait();
    return {
      items: [{ driverId: "driver-1", trips: 64, orders: 40, rides: 18, parcels: 6, cancelledAfterAssignment: 2, cancelledByDriver: 1, cancelledByCustomer: 1, gmv: 920_000, deliveryFees: 118_000, cashCollected: 410_000, avgJobMinutes: 24 }],
      nextCursor: null,
    };
  },
  async zones() {
    await wait();
    return [...mockZones];
  },
  async saveZone(id: string | undefined, body: ZoneInput) {
    await wait();
    const z = { ...body, id: id ?? `zone-${mockZones.length + 1}` } as unknown as ZoneSummary;
    const i = mockZones.findIndex((x) => x.id === id);
    if (i >= 0) mockZones[i] = { ...mockZones[i]!, ...z };
    else mockZones.push(z);
    return z;
  },
  async fareRules() {
    await wait();
    return fareRules;
  },
  async addFareRule(input: FareRuleInput) {
    await wait();
    const rule = { ...input, bookingFee: input.bookingFee ?? 0, cancellationFee: input.cancellationFee ?? 0, id: `rule-${Date.now()}`, validTo: null } as FareRule;
    fareRules = [...fareRules.map((r) => (r.zoneId === input.zoneId && r.vehicleType === input.vehicleType && !r.validTo ? { ...r, validTo: input.validFrom } : r)), rule];
    return rule;
  },
  async parcelRates() {
    await wait();
    return parcelRates;
  },
  async setParcelRate(size: ParcelSize, v: { baseFee: number; perKm: number; minimumFee: number }) {
    await wait();
    const row = { size, ...v, updatedAt: new Date().toISOString() };
    parcelRates = [...parcelRates.filter((r) => r.size !== size), row];
    return row;
  },
  async templates() {
    await wait();
    return templates;
  },
  async saveTemplate(key: string, v: Partial<Template>) {
    await wait();
    templates = templates.map((t) => (t.key === key ? { ...t, ...v } : t));
    return templates.find((t) => t.key === key)!;
  },
  async campaigns() {
    await wait();
    return campaigns;
  },
  async createCampaign(v: { title: string; body: string; audience: { app: "CUSTOMER" | "DRIVER" | "MERCHANT" }; scheduledAt?: string }) {
    await wait();
    const c: Campaign = { id: `c${Date.now()}`, ...v, scheduledAt: v.scheduledAt ?? null, sentAt: v.scheduledAt ? null : new Date().toISOString(), stats: { recipients: 0 }, createdAt: new Date().toISOString() };
    campaigns = [c, ...campaigns];
    return c;
  },
};
