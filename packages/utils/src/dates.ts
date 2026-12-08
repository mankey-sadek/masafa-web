/** أيام التقارير بتوقيت القاهرة (كما في admin-reporting). */
export const CAIRO_TZ = "Africa/Cairo";

/** تاريخ اليوم YYYY-MM-DD بتوقيت القاهرة */
export function cairoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: CAIRO_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** يضيف أيامًا لتاريخ YYYY-MM-DD */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** مدى آخر n يوم شاملًا اليوم */
export function lastDays(n: number, now?: Date): { from: string; to: string } {
  const to = cairoToday(now);
  return { from: addDays(to, -(n - 1)), to };
}

/** نسبة من نقاط الأساس للعرض: 1250 → 12.5 */
export const bpsToPercent = (bps: number) => bps / 100;
export const percentToBps = (pct: number) => Math.round(pct * 100);
