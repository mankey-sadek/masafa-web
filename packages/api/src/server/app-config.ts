import { apiOrigin, useMocks } from "./config";

export interface PublicSupport { phone?: string | null; whatsapp?: string | null; email?: string | null }

/** بيانات التواصل مع الدعم من GET /v1/app-config (عامة، كاش 5 دقايق). لو الخدمة مش متاحة نرجّع null. */
export async function getSupportContact(): Promise<PublicSupport | null> {
  if (useMocks()) return { phone: "+20225550000" };
  try {
    const res = await fetch(`${apiOrigin()}/v1/app-config`, { next: { revalidate: 300 } } as RequestInit);
    if (!res.ok) return null;
    const body = (await res.json()) as { support?: PublicSupport };
    return body.support ?? null;
  } catch {
    return null;
  }
}
