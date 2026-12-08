import type { AdCampaign, AdPlacement, Offer, OfferInput } from "@masafa/api";

/** عروض وإعلانات المتجر في وضع البيانات التجريبية. */
const wait = (ms = 200) => new Promise((r) => setTimeout(r, ms));
const day = 86_400_000;
const iso = (d: number) => new Date(Date.now() + d * day).toISOString();

let offers: Offer[] = [
  { id: "mo1", storeId: "mock-store", type: "PERCENT", value: 1500, maxDiscount: 4000, minOrderAmount: 10000, scope: "ALL", platformSharePct: 0, merchantSharePct: 100, titleAr: "خصم ١٥٪ على الطلب", titleEn: "15% off", startsAt: iso(-2), endsAt: iso(5), status: "ACTIVE", createdAt: iso(-3) },
  { id: "mo2", storeId: "mock-store", type: "FREE_DELIVERY", minOrderAmount: 20000, scope: "ALL", platformSharePct: 0, merchantSharePct: 100, titleAr: "توصيل مجاني فوق ٢٠٠", titleEn: "Free delivery over 200", startsAt: iso(1), endsAt: iso(8), status: "PENDING", createdAt: iso(-0.1) },
];
const placements: AdPlacement[] = [
  { key: "FEATURED_CARD", pricing: "PER_DAY", price: 30000, capacity: 1, used: 1, isActive: true },
  { key: "SEARCH_TOP", pricing: "PER_CLICK", price: 150, capacity: 3, used: 1, isActive: true },
  { key: "BANNER_SLOT", pricing: "PER_WEEK", price: 150000, capacity: 1, used: 0, isActive: true },
  { key: "STORE_LIST_TOP", pricing: "PER_DAY", price: 20000, capacity: 3, used: 2, isActive: true },
];
let campaigns: AdCampaign[] = [
  { id: "mc1", storeId: "mock-store", placement: "STORE_LIST_TOP", pricing: "PER_DAY", unitPrice: 20000, budget: 140000, spent: 60000, startsAt: iso(-3), endsAt: iso(4), status: "ACTIVE", impressions: 5200, clicks: 240, orders: 31, createdAt: iso(-4) },
];

export const merchantPromoMocks = {
  async offers() { await wait(); return offers; },
  async saveOffer(id: string | null, input: OfferInput) {
    await wait();
    const prev = id ? offers.find((o) => o.id === id) : undefined;
    const o: Offer = { createdAt: new Date().toISOString(), ...prev, ...input, id: id ?? `mo${Date.now()}`, storeId: "mock-store", status: "PENDING", platformSharePct: 0, merchantSharePct: 100 };
    offers = prev ? offers.map((x) => (x.id === id ? o : x)) : [o, ...offers];
    return o;
  },
  async deleteOffer(id: string) { await wait(); offers = offers.filter((o) => o.id !== id); },
  async placements() { await wait(); return placements; },
  async campaigns() { await wait(); return campaigns; },
  async requestCampaign(body: { placement: AdPlacement["key"]; startsAt: string; endsAt: string; budget?: number }) {
    await wait();
    const p = placements.find((x) => x.key === body.placement)!;
    const c: AdCampaign = { id: `mc${Date.now()}`, storeId: "mock-store", placement: body.placement, pricing: p.pricing, unitPrice: p.price, budget: body.budget ?? 0, spent: 0, startsAt: body.startsAt, endsAt: body.endsAt, status: "PENDING", impressions: 0, clicks: 0, orders: 0, createdAt: new Date().toISOString() };
    campaigns = [c, ...campaigns];
    return c;
  },
};
