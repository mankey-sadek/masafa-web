import type { WalletTx } from "./statement-view";

const base = Date.UTC(2026, 11, 8, 12, 0);
let balance = 0;
const rows: WalletTx[] = [
  { kind: "ORDER_SETTLEMENT", direction: "CREDIT", amount: 21_250, gross: 25_000, commission: 3_750, commissionBps: 1500, discount: 0, referenceType: "ORDER", referenceId: "1042", referenceNumber: 1042 },
  { kind: "ORDER_SETTLEMENT", direction: "CREDIT", amount: 13_600, gross: 16_000, commission: 2_400, commissionBps: 1500, discount: 0, referenceType: "ORDER", referenceId: "1043", referenceNumber: 1043 },
  { kind: "REFUND", direction: "DEBIT", amount: 4_500, referenceType: "ORDER", referenceId: "1043" },
  { kind: "ORDER_SETTLEMENT", direction: "CREDIT", amount: 38_250, gross: 45_000, commission: 6_750, commissionBps: 1500, discount: 0, referenceType: "ORDER", referenceId: "1047", referenceNumber: 1047 },
]
  .map((r, i) => {
    balance += r.direction === "CREDIT" ? r.amount : -r.amount;
    return { id: String(10 + i), purpose: "MAIN", balanceAfter: balance, description: null, createdAt: new Date(base - (4 - i) * 5_400_000).toISOString(), ...r } as WalletTx;
  })
  .reverse();

/** يحاكي GET /v1/wallets/me و /v1/wallets/me/transactions للمتجر (وضع NEXT_PUBLIC_USE_MOCKS=1) */
export const statementMocks = {
  async wallet() {
    await new Promise((r) => setTimeout(r, 120));
    return { balance, currency: "EGP" };
  },
  async transactions() {
    await new Promise((r) => setTimeout(r, 120));
    return { items: rows, nextCursor: null as string | null };
  },
};
