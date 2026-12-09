import type { AdminCustomer, AdminCustomerDetail } from "@masafa/api";

const rows: (AdminCustomerDetail & { ordersCount?: number; totalSpent?: number })[] = [
  { id: "00000000-0000-4000-8000-0000000000c1", fullName: "سارة محمود", phone: "+201055556666", email: "sara@example.com", locale: "ar", rating: 4.9, createdAt: "2026-11-20T09:00:00Z", ordersCount: 23, totalSpent: 412_500, addresses: [{ id: "a1", label: "البيت", area: "التجمع الخامس", street: "شارع التسعين", building: "12", floor: "3", apartment: "7", isDefault: true }] },
  { id: "00000000-0000-4000-8000-0000000000c2", fullName: "Omar Adel", phone: "+201066667777", email: null, locale: "en", rating: 4.6, createdAt: "2026-12-02T18:30:00Z", ordersCount: 4, totalSpent: 61_000, addresses: [] },
  { id: "00000000-0000-4000-8000-0000000000c3", fullName: null, phone: "+201077778888", email: null, locale: "ar", rating: 0, createdAt: "2026-12-08T06:00:00Z", ordersCount: 0, totalSpent: 0, addresses: [] },
];

/** يحاكي GET /v1/admin/customers و /{id} (وضع NEXT_PUBLIC_USE_MOCKS=1) */
export const customerMocks = {
  async list(q?: string): Promise<{ items: AdminCustomer[]; nextCursor: string | null }> {
    await new Promise((r) => setTimeout(r, 120));
    const term = q?.trim().toLowerCase();
    const items = rows
      .filter((c) => !term || [c.fullName, c.phone, c.email].some((v) => v?.toLowerCase().includes(term)))
      .map(({ addresses: _a, ...c }) => c);
    return { items, nextCursor: null };
  },
  async stats() {
    await new Promise((r) => setTimeout(r, 120));
    return { total: 12_480, newThisWeek: 316, active30d: 4_210, walletBalanceTotal: 18_450_000 };
  },
  async get(id: string): Promise<AdminCustomerDetail> {
    await new Promise((r) => setTimeout(r, 120));
    return rows.find((c) => c.id === id)!;
  },
};
