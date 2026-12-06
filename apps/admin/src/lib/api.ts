/**
 * عميل API مؤقت. عند جاهزية ملفات OpenAPI من فريق الباك إند
 * يُستبدل بعميل مولّد (openapi-typescript + openapi-fetch) داخل حزمة @masafa/api.
 */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PageQuery {
  page: number;
  pageSize: number;
  sort?: string;
  q?: string;
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export async function apiGet<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
  const url = new URL(path, BASE_URL || "http://localhost");
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}
