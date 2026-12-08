"use client";

import { unwrap } from "@masafa/api";
import type { useApi } from "@masafa/api/react";

type Api = ReturnType<typeof useApi>["api"];

export type StoreStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "CLOSED";
export interface Hours { dayOfWeek: number; opensAt: string; closesAt: string }
export interface MerchantStore {
  id: string;
  nameAr: string;
  nameEn: string;
  type: string;
  status: StoreStatus;
  phone: string | null;
  addressText: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  isOpenOverride: boolean | null;
  isOpen: boolean;
  avgPrepMinutes: number;
  /** وعد التوصيل للعميل بالدقائق (5–180)، null = بدون وعد. */
  etaPromiseMinutes?: number | null;
  minOrderAmount: number;
  commissionBps: number;
  hours: Hours[];
}
export interface StorePatch {
  isOpenOverride?: boolean | null;
  avgPrepMinutes?: number;
  etaPromiseMinutes?: number | null;
  minOrderAmount?: number;
  logoKey?: string;
  coverKey?: string;
  status?: "ACTIVE" | "PAUSED";
}
export interface Category { id: string; nameAr: string; nameEn: string; sortOrder: number; isActive: boolean; imageKey?: string | null; imageUrl?: string | null }
export interface Product {
  id: string;
  categoryId: string | null;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  imageKey: string | null;
  imageUrl: string | null;
  price: number;
  salePrice?: number | null;
  saleEndsAt?: string | null;
  unit?: Unit | null;
  unitAmount?: number | null;
  isAvailable: boolean;
  sortOrder: number;
  optionGroups: unknown[];
}
export interface ProductInput {
  categoryId?: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  imageKey?: string;
  price: number;
  /** سعر بعد خصم التاجر (أقل من price)، null يلغيه. */
  salePrice?: number | null;
  /** نهاية سعر العرض، null = مفتوح. */
  saleEndsAt?: string | null;
  unit?: Unit | null;
  unitAmount?: number | null;
  isAvailable?: boolean;
  optionGroups?: unknown[];
}
export const UNITS = ["PIECE", "KG", "G", "L", "ML", "PACK"] as const;
export type Unit = (typeof UNITS)[number];

/** سعر العرض ساري الآن؟ */
export const saleActive = (p: Pick<Product, "salePrice" | "saleEndsAt" | "price">) =>
  p.salePrice != null && p.salePrice < p.price && (!p.saleEndsAt || new Date(p.saleEndsAt) > new Date());

export interface Menu { categories: Category[]; products: Product[] }

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** يطلب رابط رفع موقّعًا من catalog ثم يرفع الصورة مباشرة للتخزين، ويرجع مفتاحها. */
export async function uploadImage(api: Api, storeId: string, file: File, mock: boolean): Promise<{ key: string; previewUrl: string }> {
  if (!IMAGE_TYPES.includes(file.type as (typeof IMAGE_TYPES)[number])) throw new Error("TYPE");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("SIZE");
  const previewUrl = URL.createObjectURL(file);
  if (mock) return { key: `stores/${storeId}/mock-${Date.now()}`, previewUrl };
  const { uploadUrl, key } = unwrap(
    await api.POST("/merchant/stores/{storeId}/uploads/image-url", { params: { path: { storeId } }, body: { contentType: file.type as "image/png" } }),
  ) as unknown as { uploadUrl: string; key: string };
  const res = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!res.ok) throw new Error("UPLOAD");
  return { key, previewUrl };
}

// ---- وضع البيانات التجريبية ----
const wait = () => new Promise((r) => setTimeout(r, 120));
let store: MerchantStore = {
  id: "mock-store", nameAr: "مشويات أبو علي", nameEn: "Abu Ali Grill", type: "RESTAURANT", status: "ACTIVE", phone: "+20225550001",
  addressText: "شارع التسعين، التجمع الخامس", logoUrl: null, coverUrl: null, isOpenOverride: null, isOpen: true, avgPrepMinutes: 20, etaPromiseMinutes: null,
  minOrderAmount: 5000, commissionBps: 1500,
  hours: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, opensAt: "10:00", closesAt: d === 4 || d === 5 ? "02:00" : "23:00" })),
};
let menu: Menu = {
  categories: [
    { id: "c1", nameAr: "مشويات", nameEn: "Grills", sortOrder: 0, isActive: true },
    { id: "c2", nameAr: "مشروبات", nameEn: "Drinks", sortOrder: 1, isActive: true },
  ],
  products: [
    { id: "p1", categoryId: "c1", nameAr: "شاورما فراخ", nameEn: "Chicken shawarma", descriptionAr: "عيش سوري وثومية", descriptionEn: null, imageKey: null, imageUrl: null, price: 7500, salePrice: 6500, saleEndsAt: null, isAvailable: true, sortOrder: 0, optionGroups: [] },
    { id: "p2", categoryId: "c1", nameAr: "كفتة نص كيلو", nameEn: "Kofta 500g", descriptionAr: null, descriptionEn: null, imageKey: null, imageUrl: null, price: 22000, isAvailable: false, sortOrder: 1, optionGroups: [{}] },
    { id: "p3", categoryId: "c2", nameAr: "عصير مانجو", nameEn: "Mango juice", descriptionAr: null, descriptionEn: null, imageKey: null, imageUrl: null, price: 3000, isAvailable: true, sortOrder: 0, optionGroups: [] },
  ],
};

export const catalogMocks = {
  async store() { await wait(); return store; },
  async patchStore(p: StorePatch) {
    await wait();
    store = { ...store, ...(p.status ? { status: p.status } : {}), ...(p.isOpenOverride !== undefined ? { isOpenOverride: p.isOpenOverride } : {}), ...(p.avgPrepMinutes ? { avgPrepMinutes: p.avgPrepMinutes } : {}), ...(p.etaPromiseMinutes !== undefined ? { etaPromiseMinutes: p.etaPromiseMinutes } : {}), ...(p.minOrderAmount !== undefined ? { minOrderAmount: p.minOrderAmount } : {}) };
    return store;
  },
  async setHours(hours: Hours[]) { await wait(); store = { ...store, hours }; return store; },
  async menu() { await wait(); return menu; },
  async addCategory(c: { nameAr: string; nameEn: string }) {
    await wait();
    const cat = { id: `c${Date.now()}`, ...c, sortOrder: menu.categories.length, isActive: true };
    menu = { ...menu, categories: [...menu.categories, cat] };
    return cat;
  },
  async updateCategory(id: string, patch: Partial<Pick<Category, "nameAr" | "nameEn" | "isActive" | "imageKey">>, previewUrl?: string) {
    await wait();
    const img = patch.imageKey === null ? { imageUrl: null } : previewUrl ? { imageUrl: previewUrl } : {};
    menu = { ...menu, categories: menu.categories.map((c) => (c.id === id ? { ...c, ...patch, ...img } : c)) };
  },
  async deleteCategory(id: string) {
    await wait();
    menu = { categories: menu.categories.filter((c) => c.id !== id), products: menu.products.map((p) => (p.categoryId === id ? { ...p, categoryId: null } : p)) };
  },
  async saveProduct(id: string | null, input: ProductInput, previewUrl?: string) {
    await wait();
    const base = { descriptionAr: null, descriptionEn: null, imageKey: null, imageUrl: null, sortOrder: 0, optionGroups: [], isAvailable: true, categoryId: null };
    const p = { ...base, ...(id ? menu.products.find((x) => x.id === id) : {}), ...input, id: id ?? `p${Date.now()}`, ...(previewUrl ? { imageUrl: previewUrl } : {}) } as Product;
    menu = { ...menu, products: id ? menu.products.map((x) => (x.id === id ? p : x)) : [...menu.products, p] };
    return p;
  },
  async setAvailable(id: string, isAvailable: boolean) { await wait(); menu = { ...menu, products: menu.products.map((p) => (p.id === id ? { ...p, isAvailable } : p)) }; },
  async remove(id: string) { await wait(); menu = { ...menu, products: menu.products.filter((p) => p.id !== id) }; },
};
