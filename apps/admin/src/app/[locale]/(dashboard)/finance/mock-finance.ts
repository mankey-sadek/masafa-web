/** يحاكي واجهات المالية في وضع NEXT_PUBLIC_USE_MOCKS=1 */
let bps = 1000;
const positions = new Map<string, { earnings: number; cashDebt: number }>([
  ["00000000-0000-4000-8000-0000000000d2", { earnings: 85000, cashDebt: 310000 }],
]);
const wait = () => new Promise((r) => setTimeout(r, 120));
export const DEBT_LIMIT = 200000;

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
};
