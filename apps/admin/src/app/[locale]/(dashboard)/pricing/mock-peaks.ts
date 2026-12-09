import type { PeakWindow, PeakWindowPatch } from "@masafa/api";

let peaks: PeakWindow[] = [
  { id: "pw1", nameAr: "صباح أيام الأسبوع", nameEn: "Weekday mornings", days: [0, 1, 2, 3, 4], startTime: "08:00", endTime: "10:00", multiplierBps: 13000, enabled: true, zoneId: null },
  { id: "pw2", nameAr: "مساء أيام الأسبوع", nameEn: "Weekday evenings", days: [0, 1, 2, 3, 4], startTime: "17:00", endTime: "20:00", multiplierBps: 15000, enabled: true, zoneId: null },
  { id: "pw3", nameAr: "ظهر الجمعة", nameEn: "Friday noon", days: [5], startTime: "13:00", endTime: "16:00", multiplierBps: 12000, enabled: false, zoneId: null },
];
const wait = () => new Promise((r) => setTimeout(r, 100));

export const peakMocks = {
  async list() {
    await wait();
    return peaks;
  },
  async patch(id: string, p: PeakWindowPatch) {
    await wait();
    peaks = peaks.map((w) => (w.id === id ? { ...w, ...p } : w));
  },
  async add(p: PeakWindowPatch) {
    await wait();
    peaks = [...peaks, { ...p, id: `pw-${Date.now()}` } as PeakWindow];
  },
  async remove(id: string) {
    await wait();
    peaks = peaks.filter((w) => w.id !== id);
  },
};
