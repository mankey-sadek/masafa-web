"use client";

import { StateProvider } from "@masafa/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } }),
  );
  const t = useTranslations("common");
  const labels = useMemo(
    () => ({
      loading: t("loading"),
      error: t("error"),
      retry: t("retry"),
      copyDetails: t("states.copyDetails"),
      copied: t("states.copied"),
      errorCode: t("states.errorCode"),
      forbidden: t("states.forbidden"),
      forbiddenHint: t("states.forbiddenHint"),
      undo: t("states.undo"),
      dismiss: t("states.dismiss"),
      noResults: t("states.noResults"),
      noResultsHint: t("states.noResultsHint"),
      clearFilters: t("states.clearFilters"),
    }),
    [t],
  );
  return (
    <QueryClientProvider client={client}>
      <StateProvider labels={labels}>{children}</StateProvider>
    </QueryClientProvider>
  );
}
