/**
 * رقم بأرقام الواجهة: عربي-هندي في العربية (ar-EG) زي الأسعار، ولاتيني في الإنجليزية.
 * ICU `{n, number}` مع locale "ar" بيطلع أرقام لاتينية، فنمرّر الرقم منسّق من هنا.
 */
export function formatNumber(n: number, locale: string = "ar"): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG").format(n);
}
