import type { AdCampaign, AdPlacement, Banner, BannerInput, Offer, OfferInput } from "@masafa/api";

/** بيانات تجريبية للبنرات والعروض وإعلانات الشركاء (NEXT_PUBLIC_USE_MOCKS=1). */
const wait = (ms = 200) => new Promise((r) => setTimeout(r, ms));
const day = 86_400_000;
const iso = (d: number) => new Date(Date.now() + d * day).toISOString();
const fail = (status: number, code: string) => Object.assign(new Error(code), { status, code });

let banners: Banner[] = [
  { id: "b1", placement: "HOME_TOP", kickerAr: "لفترة محدودة", titleAr: "توصيل مجاني لأول طلب", titleEn: "Free delivery on your first order", subtitleAr: "على كل المطاعم", ctaTextAr: "اطلب الآن", deepLink: "masafa://offers", style: "MINT", audience: "NEW_USERS", sortOrder: 0, startsAt: iso(-3), endsAt: iso(10), status: "ACTIVE", state: "LIVE", impressions: 12400, clicks: 620, orders: 88, ctr: 5 },
  { id: "b2", placement: "HOME_TOP", titleAr: "خصم ٢٠٪ على البقالة", titleEn: "20% off groceries", subtitleAr: "توصيل خلال ٢٠ دقيقة", ctaTextAr: "تسوّق", deepLink: "masafa://grocery", style: "LIME", audience: "ALL", sortOrder: 1, startsAt: iso(-1), endsAt: iso(6), status: "ACTIVE", state: "LIVE", impressions: 8100, clicks: 290, orders: 31, ctr: 3.6 },
  { id: "b3", placement: "HOME_TOP", titleAr: "مشويات أبو علي", titleEn: "Abu Ali Grill", subtitleAr: "كفتة نص كيلو بـ ١٩٩", ctaTextAr: "شوف المنيو", deepLink: "masafa://store/store-1", style: "DARK", audience: "ALL", sponsorStoreId: "store-1", sortOrder: 2, startsAt: iso(2), endsAt: iso(9), status: "ACTIVE", state: "SCHEDULED", impressions: 0, clicks: 0, orders: 0, ctr: 0 },
  { id: "b4", placement: "GROCERY_TOP", titleAr: "عروض نهاية الأسبوع", titleEn: "Weekend deals", style: "MINT", audience: "ALL", sortOrder: 0, startsAt: iso(1), endsAt: iso(3), status: "DRAFT", state: "DRAFT", impressions: 0, clicks: 0, orders: 0, ctr: 0 },
];

let offers: Offer[] = [
  { id: "o1", storeId: "store-1", storeName: "مشويات أبو علي", type: "PERCENT", value: 2000, maxDiscount: 5000, minOrderAmount: 15000, scope: "ALL", platformSharePct: 0, merchantSharePct: 100, titleAr: "خصم ٢٠٪", titleEn: "20% off", startsAt: iso(0), endsAt: iso(7), status: "PENDING", createdAt: iso(-0.1) },
  { id: "o2", storeId: "store-2", storeName: "بيتزا الحي", type: "BOGO", scope: "ITEMS", productIds: ["p9"], platformSharePct: 0, merchantSharePct: 100, titleAr: "١+١ على البيتزا الصغيرة", titleEn: "1+1 small pizza", startsAt: iso(-2), endsAt: iso(5), status: "ACTIVE", createdAt: iso(-3) },
  { id: "o3", storeId: null, storeName: null, code: "MASAFA50", type: "FIXED", value: 5000, minOrderAmount: 20000, scope: "ALL", platformSharePct: 100, merchantSharePct: 0, isPublic: true, firstOrderOnly: true, titleAr: "٥٠ ج.م لأول طلب", titleEn: "EGP 50 off first order", startsAt: iso(-10), endsAt: iso(20), status: "ACTIVE", createdAt: iso(-10) },
  { id: "o4", storeId: null, storeName: null, code: "SEKKA20", type: "PERCENT", value: 2000, minOrderAmount: 20000, scope: "ALL", platformSharePct: 100, merchantSharePct: 0, isPublic: true, firstOrderOnly: true, titleAr: "حملة رمضان", titleEn: "Ramadan", startsAt: iso(5), endsAt: iso(30), status: "SCHEDULED", createdAt: iso(-10) },
  { id: "o5", storeId: null, storeName: null, code: "SEKKA10", type: "PERCENT", value: 1000, minOrderAmount: 20000, scope: "ALL", platformSharePct: 100, merchantSharePct: 0, isPublic: true, firstOrderOnly: true, titleAr: "عودة المدارس", titleEn: "Back to school", startsAt: iso(-40), endsAt: iso(-10), status: "ENDED", createdAt: iso(-10) },
];

let placements: AdPlacement[] = [
  { key: "FEATURED_CARD", pricing: "PER_DAY", price: 30000, capacity: 1, used: 1, isActive: true },
  { key: "SEARCH_TOP", pricing: "PER_CLICK", price: 150, capacity: 3, used: 1, isActive: true },
  { key: "BANNER_SLOT", pricing: "PER_WEEK", price: 150000, capacity: 1, used: 0, isActive: true },
  { key: "STORE_LIST_TOP", pricing: "PER_DAY", price: 20000, capacity: 3, used: 2, isActive: true },
];

let campaigns: AdCampaign[] = [
  { id: "c1", storeId: "store-2", storeName: "بيتزا الحي", placement: "BANNER_SLOT", pricing: "PER_WEEK", unitPrice: 150000, budget: 150000, spent: 0, startsAt: iso(1), endsAt: iso(8), status: "PENDING", impressions: 0, clicks: 0, orders: 0, createdAt: iso(-0.2) },
  { id: "c2", storeId: "store-1", storeName: "مشويات أبو علي", placement: "FEATURED_CARD", pricing: "PER_DAY", unitPrice: 30000, budget: 210000, spent: 90000, startsAt: iso(-3), endsAt: iso(4), status: "ACTIVE", impressions: 9400, clicks: 410, orders: 52, createdAt: iso(-4) },
  { id: "c3", storeId: "store-1", storeName: "مشويات أبو علي", placement: "SEARCH_TOP", pricing: "PER_CLICK", unitPrice: 150, budget: 50000, spent: 50000, startsAt: iso(-9), endsAt: iso(-1), status: "EXHAUSTED", impressions: 21000, clicks: 333, orders: 40, createdAt: iso(-10) },
];

export const promoMocks = {
  async banners(placement?: string) {
    await wait();
    return banners.filter((b) => !placement || b.placement === placement).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  },
  async bannerStats() {
    await wait();
    const live = banners.filter((b) => b.state === "LIVE");
    const imp = banners.reduce((s, b) => s + (b.impressions ?? 0), 0);
    const clk = banners.reduce((s, b) => s + (b.clicks ?? 0), 0);
    return { activeBanners: live.length, impressions: imp, clicks: clk, ctr: imp ? (clk / imp) * 100 : 0, orders: banners.reduce((s, b) => s + (b.orders ?? 0), 0) };
  },
  async saveBanner(id: string | null, input: BannerInput) {
    await wait();
    const live = banners.filter((b) => b.placement === input.placement && b.status === "ACTIVE" && b.id !== id).length;
    if (input.status === "ACTIVE" && live >= 5) throw fail(409, "PLACEMENT_FULL");
    const state = input.status === "DRAFT" ? "DRAFT" : new Date(input.startsAt) > new Date() ? "SCHEDULED" : "LIVE";
    const prev = id ? banners.find((b) => b.id === id) : undefined;
    const b: Banner = { impressions: 0, clicks: 0, orders: 0, ctr: 0, sortOrder: banners.length, ...prev, ...input, id: id ?? `b${Date.now()}`, state };
    banners = prev ? banners.map((x) => (x.id === id ? b : x)) : [...banners, b];
    return b;
  },
  async deleteBanner(id: string) {
    await wait();
    banners = banners.filter((b) => b.id !== id);
  },
  async reorder(ids: string[]) {
    await wait();
    banners = banners.map((b) => (ids.includes(b.id!) ? { ...b, sortOrder: ids.indexOf(b.id!) } : b));
  },
  async offerStats() {
    await wait();
    return { activeOffers: offers.filter((o) => o.status === "ACTIVE").length, ordersWithOffer: 412, ordersWithOfferPct: 32, platformCost: 1_845_000, merchantCost: 2_310_000 };
  },
  async offers(status?: string) {
    await wait();
    return offers.filter((o) => !status || o.status === status);
  },
  async saveOffer(id: string | null, input: OfferInput) {
    await wait();
    if (input.code && offers.some((o) => o.code === input.code!.toUpperCase() && o.id !== id)) throw fail(409, "OFFER_CODE_TAKEN");
    const prev = id ? offers.find((o) => o.id === id) : undefined;
    const pct = input.platformSharePct ?? 0;
    const o: Offer = { createdAt: new Date().toISOString(), ...prev, ...input, code: input.code?.toUpperCase() ?? null, id: id ?? `o${Date.now()}`, status: input.draft ? "DRAFT" : "ACTIVE", merchantSharePct: 100 - pct, storeName: input.storeId ? (input.storeId === "store-2" ? "بيتزا الحي" : "مشويات أبو علي") : null };
    offers = prev ? offers.map((x) => (x.id === id ? o : x)) : [o, ...offers];
    return o;
  },
  async decideOffer(id: string, approve: boolean, reason?: string) {
    await wait();
    offers = offers.map((o) => (o.id === id ? { ...o, status: approve ? "ACTIVE" : "REJECTED", rejectionReason: approve ? null : (reason ?? null) } : o));
  },
  async placements() {
    await wait();
    return placements;
  },
  async setPlacement(key: string, patch: Partial<AdPlacement>) {
    await wait();
    placements = placements.map((p) => (p.key === key ? { ...p, ...patch } : p));
  },
  async campaigns(status?: string) {
    await wait();
    const group: Record<string, string[]> = { APPROVED: ["APPROVED", "ACTIVE"], ENDED: ["ENDED", "EXHAUSTED"] };
    return campaigns.filter((c) => !status || (group[status] ?? [status]).includes(c.status!));
  },
  async decideCampaign(id: string, action: "approve" | "reject" | "end", extra?: { bannerId?: string; reason?: string }) {
    await wait();
    const c = campaigns.find((x) => x.id === id);
    if (action === "approve" && c?.placement === "BANNER_SLOT" && !extra?.bannerId) throw fail(400, "BANNER_REQUIRED");
    campaigns = campaigns.map((x) =>
      x.id === id
        ? { ...x, status: action === "approve" ? "APPROVED" : action === "reject" ? "REJECTED" : "ENDED", bannerId: extra?.bannerId ?? x.bannerId, rejectionReason: extra?.reason ?? x.rejectionReason }
        : x,
    );
  },
};
