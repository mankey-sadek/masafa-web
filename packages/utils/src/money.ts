/**
 * كل المبالغ في النظام تُخزن وتُنقل بالقروش (عدد صحيح) لتجنب أخطاء الكسور.
 * هذه الدوال هي المكان الوحيد الذي يحوّلها إلى نص بالجنيه للعرض.
 */
export type Piasters = number;

export type MoneyLocale = "ar" | "en";

const LOCALE_TAG: Record<MoneyLocale, string> = {
  ar: "ar-EG",
  en: "en-EG",
};

/** يحوّل قروشًا إلى نص بالجنيه المصري، مثلًا 12550 → "‏١٢٥٫٥٠ ج.م.‏" */
export function formatMoney(piasters: Piasters, locale: MoneyLocale = "ar"): string {
  if (!Number.isInteger(piasters)) {
    throw new TypeError(`formatMoney expects an integer number of piasters, got ${piasters}`);
  }
  return new Intl.NumberFormat(LOCALE_TAG[locale], {
    style: "currency",
    currency: "EGP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(piasters / 100);
}

/** يحوّل إدخال المستخدم بالجنيه (مثل "125.5") إلى قروش. يرجع null إن لم يكن رقمًا صالحًا. */
export function parsePounds(input: string): Piasters | null {
  const normalized = input
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٫/g, ".")
    .replace(/[,٬\s]/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole = "0", frac = ""] = normalized.replace("-", "").split(".");
  const value = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return normalized.startsWith("-") ? -value : value;
}

/** نسبة العمولة تُخزن بنقاط الأساس (basis points): 1250 = 12.5% */
export function commissionOf(amount: Piasters, rateBps: number): Piasters {
  return Math.round((amount * rateBps) / 10_000);
}
