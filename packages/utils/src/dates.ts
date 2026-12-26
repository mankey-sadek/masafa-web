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

export type Range = { from: string; to: string };

/** من أول الشهر الحالي لليوم (القاهرة) */
export function thisMonth(now?: Date): Range {
  const to = cairoToday(now);
  return { from: `${to.slice(0, 8)}01`, to };
}

/** الشهر الماضي كاملًا */
export function lastMonth(now?: Date): Range {
  const firstThis = `${cairoToday(now).slice(0, 8)}01`;
  const to = addDays(firstThis, -1);
  return { from: `${to.slice(0, 8)}01`, to };
}

/** من السبت لليوم (الأسبوع في مصر يبدأ السبت) */
export function thisWeek(now?: Date): Range {
  const to = cairoToday(now);
  const dow = new Date(`${to}T00:00:00Z`).getUTCDay(); // 0 = الأحد
  return { from: addDays(to, -((dow + 1) % 7)), to };
}

/** الأسبوع الماضي كاملًا (سبت → جمعة) */
export function lastWeek(now?: Date): Range {
  const start = thisWeek(now).from;
  return { from: addDays(start, -7), to: addDays(start, -1) };
}

/** تنسيق تاريخ من غير ما الصفحة تقع: قيمة ناقصة أو غير صالحة تظهر «—» بدل RangeError (Invalid time value). */
export function fmtDate(fmt: Intl.DateTimeFormat, value: string | number | Date | null | undefined, fallback = "—"): string {
  if (value == null || value === "") return fallback;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? fallback : fmt.format(d);
}

/** ميعاد بتوقيت القاهرة ("2026-12-27", "17:00") إلى ISO، أيًا كان توقيت المتصفح. */
export function cairoIso(day: string, time: string): string {
  const wall = Date.parse(`${day}T${time}:00Z`);
  const offset = (at: number) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", { timeZone: CAIRO_TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
        .formatToParts(new Date(at))
        .map((x) => [x.type, Number(x.value)]),
    );
    return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!) - at;
  };
  return new Date(wall - offset(wall - offset(wall))).toISOString();
}
