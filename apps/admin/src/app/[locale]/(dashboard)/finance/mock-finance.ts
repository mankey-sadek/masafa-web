import type { Payout } from "./payouts";

/** يحاكي واجهات المالية في وضع NEXT_PUBLIC_USE_MOCKS=1 */
let bps = 1000;
const positions = new Map<string, { earnings: number; cashDebt: number }>([
  ["00000000-0000-4000-8000-0000000000d2", { earnings: 85000, cashDebt: 310000 }],
]);
const wait = () => new Promise((r) => setTimeout(r, 120));
export const DEBT_LIMIT = 200000;


let payouts: Payout[] = [
  { id: "00000000-0000-4000-8000-0000000000p1", ownerType: "DRIVER", ownerId: "00000000-0000-4000-8000-0000000000d2", amount: 75_000, method: "VODAFONE_CASH", destination: { phone: "01022223333" }, status: "REQUESTED", note: null, createdAt: "2026-12-08T06:10:00Z", paidAt: null },
  { id: "00000000-0000-4000-8000-0000000000p2", ownerType: "STORE", ownerId: "5b1c0e2a-0000-4000-8000-000000000001", amount: 1_250_000, method: "BANK", destination: { bank: "CIB", iban: "EG38…4521" }, status: "APPROVED", note: null, createdAt: "2026-12-07T15:40:00Z", paidAt: null },
  { id: "00000000-0000-4000-8000-0000000000p3", ownerType: "DRIVER", ownerId: "00000000-0000-4000-8000-0000000000d4", amount: 40_000, method: "INSTAPAY", destination: { handle: "ahmed@instapay" }, status: "PAID", note: "TRX-88412", createdAt: "2026-12-06T10:00:00Z", paidAt: "2026-12-06T13:00:00Z" },
];

export const financeMocks = {
  async getCommission() {
    await wait();
    return { deliveryCommissionBps: bps };
  },
  async setCommission(v: number) {
    await wait();
    bps = v;
    return { deliveryCommissionBps: bps };
  },
  async remit(driverId: string, amount: number) {
    await wait();
    const p = positions.get(driverId) ?? { earnings: 0, cashDebt: 0 };
    p.cashDebt -= amount;
    positions.set(driverId, p);
    const net = p.earnings - p.cashDebt;
    return { ownerType: "DRIVER", ownerId: driverId, ...p, net, limit: DEBT_LIMIT, exceeded: -net > DEBT_LIMIT };
  },

  async payouts(status?: string, ownerType?: string) {
    await wait();
    return { items: payouts.filter((p) => (!status || p.status === status) && (!ownerType || p.ownerType === ownerType)), nextCursor: null };
  },
  async decide(id: string, decision: "APPROVE" | "REJECT" | "MARK_PAID", note?: string) {
    await wait();
    const status = decision === "APPROVE" ? "APPROVED" : decision === "REJECT" ? "REJECTED" : "PAID";
    payouts = payouts.map((p) => (p.id === id ? { ...p, status, note: note ?? p.note, paidAt: status === "PAID" ? new Date().toISOString() : p.paidAt } : p));
    return payouts.find((p) => p.id === id);
  },
  async settlements(ownerType: "DRIVER" | "STORE") {
    await wait();
    const items =
      ownerType === "DRIVER"
        ? [{ ownerType, ownerId: "00000000-0000-4000-8000-0000000000d2", jobs: 41, earned: 512_000, paidOut: 300_000, cashCollected: 880_000, cashRemitted: 600_000, cashDebtNow: 310_000, balanceNow: 85_000, onHoldNow: 75_000 }]
        : [{ ownerType, ownerId: "5b1c0e2a-0000-4000-8000-000000000001", jobs: 128, earned: 4_210_000, paidOut: 2_000_000, balanceNow: 2_210_000, onHoldNow: 1_250_000 }];
    return { items, nextCursor: null };
  },
};
