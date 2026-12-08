"use client";

import { unwrap, type AdminCustomer, type AdminCustomerDetail } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, DataTable, ErrorState, LoadingState } from "@masafa/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useTableLabels } from "@/lib/labels";
import { customerMocks } from "./mock-customers";

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function CustomerDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useTranslations("admin.customers");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "customer", id, mock],
    queryFn: async (): Promise<AdminCustomerDetail> =>
      mock ? customerMocks.get(id) : (unwrap(await api.GET("/admin/customers/{id}", { params: { path: { id } } })) as unknown as AdminCustomerDetail),
  });
  return (
    <Card className="flex flex-col gap-3" aria-label={t("details")} role="region">
      <div className="flex items-center justify-between gap-2">
        <CardTitle>{q.data?.fullName ?? t("details")}</CardTitle>
        <Button size="sm" variant="ghost" onClick={onClose}>{t("close")}</Button>
      </div>
      {q.isPending ? (
        <LoadingState label={c("loading")} />
      ) : q.isError ? (
        <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => q.refetch()} />
      ) : (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
            <dt className="text-muted">{t("phone")}</dt><dd dir="ltr" className="text-start">{q.data.phone}</dd>
            <dt className="text-muted">{t("email")}</dt><dd dir="ltr" className="text-start">{q.data.email ?? "—"}</dd>
            <dt className="text-muted">{t("rating")}</dt><dd>{q.data.rating > 0 ? q.data.rating.toFixed(1) : "—"}</dd>
          </dl>
          <h3 className="text-h3 font-semibold">{t("addresses")}</h3>
          {q.data.addresses.length === 0 ? (
            <p className="text-label text-muted">{t("noAddresses")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {q.data.addresses.map((a) => (
                <li key={a.id} className="rounded-md border border-border p-2 text-label">
                  <span className="flex items-center gap-2 font-semibold">{a.label}{a.isDefault && <Badge tone="brand">{t("default")}</Badge>}</span>
                  <span className="text-muted">{[a.area, a.street, a.building && `#${a.building}`, a.floor, a.apartment].filter(Boolean).join("، ")}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

export function CustomersView() {
  const t = useTranslations();
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const [selected, setSelected] = useState<string>();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  useEffect(() => setCursors([undefined]), [q]);

  const list = useQuery({
    queryKey: ["admin", "customers", q, cursor, mock],
    queryFn: async (): Promise<{ items: AdminCustomer[]; nextCursor: string | null }> =>
      mock
        ? customerMocks.list(q)
        : (unwrap(await api.GET("/admin/customers", { params: { query: { q: q || undefined, cursor, limit: 20 } } })) as unknown as { items: AdminCustomer[]; nextCursor: string | null }),
    placeholderData: keepPreviousData,
  });

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium" });
  const columns: ColumnDef<AdminCustomer>[] = [
    { accessorKey: "fullName", header: t("admin.customers.name"), cell: ({ row }) => row.original.fullName ?? "—" },
    { accessorKey: "phone", header: t("admin.customers.phone"), cell: ({ row }) => <span dir="ltr">{row.original.phone}</span> },
    { accessorKey: "email", header: t("admin.customers.email"), cell: ({ row }) => <span dir="ltr">{row.original.email ?? "—"}</span> },
    { accessorKey: "createdAt", header: t("admin.customers.joined"), cell: ({ row }) => dateFmt.format(new Date(row.original.createdAt)) },
    {
      id: "open",
      header: "",
      cell: ({ row }) => (
        <Button size="sm" variant="outline" aria-label={`${t("admin.customers.show")} ${row.original.fullName ?? row.original.phone}`} onClick={() => setSelected(row.original.id)}>
          {t("admin.customers.show")}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("admin.nav.customers")}</h1>
      <label className="flex max-w-md flex-col gap-1.5 text-label font-semibold">
        {t("admin.customers.search")}
        <input type="search" className="min-h-touch rounded-md border border-border bg-surface px-3 text-body font-normal" value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_22rem]">
        <DataTable
          columns={columns}
          data={list.data?.items ?? []}
          getRowId={(r) => r.id}
          isLoading={list.isPending}
          error={list.isError}
          onRetry={() => list.refetch()}
          labels={labels}
          pagination={{
            page: cursors.length,
            canPrev: cursors.length > 1,
            canNext: Boolean(list.data?.nextCursor),
            onPrev: () => setCursors((s) => s.slice(0, -1)),
            onNext: () => list.data?.nextCursor && setCursors((s) => [...s, list.data!.nextCursor!]),
          }}
        />
        {selected && <CustomerDetail key={selected} id={selected} onClose={() => setSelected(undefined)} />}
      </div>
    </div>
  );
}
