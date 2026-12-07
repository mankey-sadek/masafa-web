"use client";

import { useLocale } from "next-intl";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { createBrowserApi, type BrowserApi } from "../client";

interface ApiContextValue {
  api: BrowserApi;
  /** NEXT_PUBLIC_USE_MOCKS=1: الصفحات تستخدم البيانات التجريبية بدل الـ API */
  mock: boolean;
}

const ApiContext = createContext<ApiContextValue | null>(null);

export function ApiProvider({ loginPath, children }: { loginPath: string; children: ReactNode }) {
  const locale = useLocale();
  const value = useMemo<ApiContextValue>(
    () => ({
      mock: process.env.NEXT_PUBLIC_USE_MOCKS === "1",
      api: createBrowserApi({
        locale: () => locale,
        onUnauthorized: () => {
          if (!window.location.pathname.endsWith("/login")) window.location.assign(loginPath);
        },
      }),
    }),
    [locale, loginPath],
  );
  return <ApiContext.Provider value={value}>{children}</ApiContext.Provider>;
}

export function useApi(): ApiContextValue {
  const ctx = useContext(ApiContext);
  if (!ctx) throw new Error("useApi must be used inside <ApiProvider>");
  return ctx;
}
