import type { AdminStore, StoreStatus } from "./stores-list";

let stores: AdminStore[] = [
  { id: "5b1c0e2a-0000-4000-8000-000000000001", nameAr: "مشويات أبو علي", nameEn: "Abu Ali Grill", type: "RESTAURANT", status: "ACTIVE", ownerPhone: "+201012345678", phone: "+20225550001", zoneId: null, commissionBps: 1500, logoUrl: null, rating: 4.7, createdAt: "2026-12-01T10:00:00Z" },
  { id: "5b1c0e2a-0000-4000-8000-000000000002", nameAr: "صيدلية الشفاء", nameEn: "El Shefaa Pharmacy", type: "PHARMACY", status: "DRAFT", ownerPhone: "+201023456789", phone: null, zoneId: null, commissionBps: 800, logoUrl: null, rating: 0, createdAt: "2026-12-08T07:00:00Z" },
  { id: "5b1c0e2a-0000-4000-8000-000000000003", nameAr: "بقالة الحي", nameEn: "Corner Grocery", type: "GROCERY", status: "PAUSED", ownerPhone: "+201034567890", phone: null, zoneId: null, commissionBps: 1000, logoUrl: null, rating: 4.2, createdAt: "2026-12-03T12:00:00Z" },
];
const wait = () => new Promise((r) => setTimeout(r, 120));

/** يحاكي /v1/admin/stores (وضع NEXT_PUBLIC_USE_MOCKS=1) */
export const storeMocks = {
  async list(q?: string, status?: StoreStatus) {
    await wait();
    const term = q?.toLowerCase();
    return { items: stores.filter((s) => (!status || s.status === status) && (!term || [s.nameAr, s.nameEn, s.ownerPhone].some((v) => v.toLowerCase().includes(term)))), nextCursor: null };
  },
  async setStatus(id: string, status: StoreStatus) {
    await wait();
    stores = stores.map((s) => (s.id === id ? { ...s, status } : s));
    return stores.find((s) => s.id === id);
  },
  async setCommission(id: string, commissionBps: number) {
    await wait();
    stores = stores.map((s) => (s.id === id ? { ...s, commissionBps } : s));
    return stores.find((s) => s.id === id);
  },
};
