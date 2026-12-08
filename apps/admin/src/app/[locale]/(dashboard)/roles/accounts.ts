"use client";

export type AccountRole = "CUSTOMER" | "DRIVER" | "MERCHANT_OWNER" | "MERCHANT_STAFF" | "ADMIN" | "SUPPORT";
export interface Account {
  id: string;
  phone: string;
  email: string | null;
  isActive: boolean;
  roles: { role: AccountRole; storeId: string | null; grantedAt: string }[];
  createdAt: string;
  lastLoginAt: string | null;
  deletionRequestedAt?: string | null;
}

const wait = () => new Promise((r) => setTimeout(r, 120));
const at = "2026-12-01T09:00:00Z";
let accounts: Account[] = [
  { id: "00000000-0000-4000-8000-00000000a001", phone: "+201099000001", email: null, isActive: true, roles: [{ role: "ADMIN", storeId: null, grantedAt: at }], createdAt: at, lastLoginAt: "2026-12-08T07:00:00Z" },
  { id: "00000000-0000-4000-8000-00000000a002", phone: "+201099000002", email: null, isActive: true, roles: [{ role: "SUPPORT", storeId: null, grantedAt: at }], createdAt: at, lastLoginAt: null },
  { id: "00000000-0000-4000-8000-0000000000c1", phone: "+201055556666", email: "sara@example.com", isActive: true, roles: [{ role: "CUSTOMER", storeId: null, grantedAt: at }], createdAt: at, lastLoginAt: at },
  { id: "00000000-0000-4000-8000-0000000000c2", phone: "+201066667777", email: null, isActive: true, roles: [{ role: "CUSTOMER", storeId: null, grantedAt: at }], createdAt: at, lastLoginAt: at },
  { id: "00000000-0000-4000-8000-0000000000c3", phone: "+201077778888", email: null, isActive: false, roles: [{ role: "CUSTOMER", storeId: null, grantedAt: at }], createdAt: at, lastLoginAt: null },
];

/** يحاكي /v1/admin/accounts و /v1/admin/staff (وضع NEXT_PUBLIC_USE_MOCKS=1) */
export const accountMocks = {
  async team() {
    await wait();
    return { items: accounts.filter((a) => a.roles.some((r) => r.role === "ADMIN" || r.role === "SUPPORT")), nextCursor: null };
  },
  async get(id: string) {
    await wait();
    return accounts.find((a) => a.id === id) ?? null;
  },
  async setActive(id: string, active: boolean) {
    await wait();
    accounts = accounts.map((a) => (a.id === id ? { ...a, isActive: active } : a));
    return accounts.find((a) => a.id === id);
  },
  async addStaff(phone: string, role: "ADMIN" | "SUPPORT") {
    await wait();
    const existing = accounts.find((a) => a.phone === phone);
    const grant = { role, storeId: null, grantedAt: new Date().toISOString() };
    if (existing) {
      accounts = accounts.map((a) => (a.id === existing.id && !a.roles.some((r) => r.role === role) ? { ...a, roles: [...a.roles, grant] } : a));
    } else {
      accounts = [...accounts, { id: `00000000-0000-4000-8000-${Date.now().toString().slice(-12)}`, phone, email: null, isActive: true, roles: [grant], createdAt: grant.grantedAt, lastLoginAt: null }];
    }
    return accounts.find((a) => a.phone === phone);
  },
  async revoke(id: string, role: "ADMIN" | "SUPPORT") {
    await wait();
    if (role === "ADMIN" && accounts.filter((a) => a.roles.some((r) => r.role === "ADMIN")).length <= 1) throw Object.assign(new Error("LAST_ADMIN"), { code: "LAST_ADMIN" });
    accounts = accounts.map((a) => (a.id === id ? { ...a, roles: a.roles.filter((r) => r.role !== role) } : a));
  },
};
