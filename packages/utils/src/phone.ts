/**
 * يحوّل رقم جوال مصري لصيغة E.164 التي تقبلها خدمة auth (+20 ثم 10 أرقام تبدأ بـ 10/11/12/15).
 * يقبل: 01012345678، 1012345678، +201012345678، 00201012345678، وبأرقام عربية.
 * يرجع null إن لم يكن رقمًا صالحًا.
 */
export function normalizeEgyptPhone(input: string): string | null {
  const digits = input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[^\d+]/g, "");
  const local = digits.replace(/^(\+20|0020|20)(?=1)/, "").replace(/^0(?=1)/, "");
  return /^1[0125]\d{8}$/.test(local) ? `+20${local}` : null;
}
