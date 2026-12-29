import { mockAssign } from "../orders/mock-orders";

export type OfferOutcome = "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED" | "TAKEN" | "CANCELLED";
export type OfferReason = "FAR" | "STORE_LATE" | "LOW_PAY" | "OTHER" | "NONE";

export interface DispatchAlert { jobId: string; jobType: string; number: number | null; storeId: string | null; storeName: string | null; refusals: number; raisedAt: string; waitingSince: string }
export interface DispatchOffer {
  offerId: string; driverId: string; driverName: string | null; mode: "BEST" | "BROADCAST" | "MANUAL" | null; sentAt: string; distanceM: number | null;
  cost: number | null; delayMin: number | null; waitMin: number | null; travelMin: number | null; fairness: number | null;
  stack: "SAME_STORE" | "NEXT" | null; outcome: OfferOutcome; reason: OfferReason | null;
}
export interface DispatchSummary {
  outcomes: Partial<Record<OfferOutcome, number>>;
  rejectReasons: Partial<Record<OfferReason, number>>;
  acceptedByMode: Partial<Record<"BEST" | "BROADCAST" | "MANUAL" | "UNKNOWN", number>>;
  retentionDays: number;
}
export interface AssignableDriver { driverId: string; driverName: string | null; distanceM: number; arrivalS: number; stack?: "SAME_STORE" | "NEXT"; refused: boolean }
export interface PrepTime { storeId: string; storeName: string | null; samples: number; avgMinutes: number; stddevMinutes: number; policy: "TIMED" | "ON_SIGNAL"; enoughSamples: boolean }
export interface Shift { id: string; startsAt: string; endsAt: string; capacity: number; booked: number }
export interface ShiftBooking { driverId: string; name: string | null; phone: string; bookedAt: string }
export interface NewShift { startsAt: string; endsAt: string; capacity: number; days: number }

const wait = () => new Promise((r) => setTimeout(r, 120));
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const HOUR = 3_600_000;
const startOf = (days: number, hour: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + days); d.setUTCHours(hour, 0, 0, 0); return d.getTime(); };
let shifts: Shift[] = [1, 2].map((d) => ({ id: `shift-${d}`, startsAt: new Date(startOf(d, 16)).toISOString(), endsAt: new Date(startOf(d, 21)).toISOString(), capacity: 75, booked: 41 + d }));

/** وضع NEXT_PUBLIC_USE_MOCKS=1 (في ذاكرة المتصفح). */
const assigned = new Set<string>();

export const dispatchMocks = {
  async assignable(): Promise<{ items: AssignableDriver[] }> {
    await wait();
    return {
      items: [
        { driverId: "driver-1", driverName: "أحمد حسن", distanceM: 900, arrivalS: 240, refused: true },
        { driverId: "driver-2", driverName: "محمود سامي", distanceM: 4200, arrivalS: 780, stack: "NEXT", refused: false },
      ],
    };
  },
  async assign(orderId: string, driverId: string): Promise<void> {
    await wait();
    assigned.add(orderId);
    mockAssign(orderId, driverId);
  },
  async alerts(): Promise<{ items: DispatchAlert[] }> {
    await wait();
    return { items: assigned.has("mock-stalled") ? [] : [{ jobId: "mock-stalled", jobType: "order", number: 20431, storeId: "mock-store", storeName: "مشويات السكة", refusals: 2, raisedAt: ago(1), waitingSince: ago(4) }] };
  },
  async offers(): Promise<{ items: DispatchOffer[] }> {
    await wait();
    const base = { distanceM: 900, cost: 1.5, delayMin: 0, waitMin: 0, travelMin: 5, fairness: 0, stack: null, reason: null };
    return {
      items: [
        { ...base, offerId: "o2", driverId: "driver-2", driverName: "محمود سامي", mode: "BEST", sentAt: ago(6), outcome: "ACCEPTED", stack: "NEXT" },
        { ...base, offerId: "o1", driverId: "driver-1", driverName: "أحمد حسن", mode: "BEST", sentAt: ago(7), outcome: "REJECTED", reason: "STORE_LATE", cost: 7.6, distanceM: 2100 },
      ],
    };
  },
  async summary(): Promise<DispatchSummary> {
    await wait();
    return { outcomes: { ACCEPTED: 182, REJECTED: 31, EXPIRED: 14, TAKEN: 40, CANCELLED: 3 }, rejectReasons: { FAR: 12, STORE_LATE: 9, LOW_PAY: 4, OTHER: 1, NONE: 5 }, acceptedByMode: { BEST: 171, BROADCAST: 11, MANUAL: 4 }, retentionDays: 30 };
  },
  async prepTimes(): Promise<{ items: PrepTime[] }> {
    await wait();
    return {
      items: [
        { storeId: "s1", storeName: "شاورما الريّس", samples: 212, avgMinutes: 11.4, stddevMinutes: 1.8, policy: "TIMED", enoughSamples: true },
        { storeId: "s2", storeName: "مشويات السكة", samples: 96, avgMinutes: 24.1, stddevMinutes: 6.3, policy: "ON_SIGNAL", enoughSamples: true },
        { storeId: "s3", storeName: "بيتزا الميدان", samples: 4, avgMinutes: 15, stddevMinutes: 1.1, policy: "ON_SIGNAL", enoughSamples: false },
      ],
    };
  },
  async shifts(): Promise<{ items: Shift[] }> {
    await wait();
    return { items: [...shifts].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) };
  },
  async createShift(s: NewShift) {
    await wait();
    const move = (iso: string, d: number) => new Date(new Date(iso).getTime() + d * 24 * HOUR).toISOString();
    shifts = [...shifts, ...Array.from({ length: s.days }, (_, i) => ({ id: `new-${Date.now()}-${i}`, startsAt: move(s.startsAt, i), endsAt: move(s.endsAt, i), capacity: s.capacity, booked: 0 }))];
  },
  async cancelShift(id: string) {
    await wait();
    shifts = shifts.filter((s) => s.id !== id);
  },
  async bookings(): Promise<{ items: ShiftBooking[] }> {
    await wait();
    return { items: [{ driverId: "driver-1", name: "أحمد حسن", phone: "+201199000101", bookedAt: ago(300) }] };
  },
};
