import type { AppKind } from "../types";

export const ACCESS_COOKIE = "ms_at";
export const REFRESH_COOKIE = "ms_rt";

export interface ServerApiConfig {
  app: AppKind;
}

/** عنوان الـ API بدون /v1، مثل https://api-dev.coditvision.com:8443 (من الخادم فقط). */
export function apiOrigin(): string {
  const origin = process.env.API_ORIGIN;
  if (!origin) throw new Error("API_ORIGIN is not set. Set it, or run with NEXT_PUBLIC_USE_MOCKS=1.");
  return origin.replace(/\/+$/, "");
}

export function useMocks(): boolean {
  return process.env.NEXT_PUBLIC_USE_MOCKS === "1";
}

export const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};
