"use client";

import { unwrap, type AdminCustomer, type AdminDriver, type CursorPage, type OrderView } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Card, CardTitle, EmptyState, LoadingState, PageHeader } from "@masafa/ui";
import { orderRef } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { customerMocks } from "../customers/mock-customers";
import { driverMocks } from "../drivers/mock-drivers";
import { storeMocks } from "../merchants/mock-stores";
import { fetchMockJobs, fetchMockOrders } from "../orders/mock-orders";

type Hit = { key: string; title: string; sub?: string; href?: string };
type Groups = { jobs: Hit[]; customers: Hit[]; drivers: Hit[]; stores: Hit[] };
type RawJob = { id: string; number: number; status: string; customerName?: string | null };

/** أرقام عربية → لاتينية، ومن غير بادئة MS- */
const toNumber = (q: string) => q.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/^ms-?/i, "").replace(/\D/g, "");

/** بحث شامل من الشريط العلوي: الطلبات والمشاوير والطرود بالرقم، والعملاء والمناديب والمتاجر بالاسم أو الهاتف. */
export function SearchView({ q }: { q: string }) {
  const t = useTranslations("admin.search");
  const tt = useTranslations();
  const { api, mock } = useApi();
  const num = toNumber(q);
  const term = q.toLowerCase();
  const digits = q.replace(/\D/g, "").replace(/^(20|0)/, "");

  const res = useQuery({
    queryKey: ["admin", "search", q, mock],
    enabled: q.length > 0,
    queryFn: async (): Promise<Groups> => {
      const jobs = async (): Promise<Hit[]> => {
        if (!num || num.length > 12) return [];
        const query = { q: num, limit: 5 };
        const [o, r, p] = await Promise.allSettled([
          mock ? fetchMockOrders(query) : (unwrap(await api.GET("/admin/orders", { params: { query } })) as unknown as CursorPage<OrderView & { customerName?: string | null }>),
          mock ? fetchMockJobs("rides", query) : (unwrap(await api.GET("/admin/rides", { params: { query } })) as unknown as { items: RawJob[] }),
          mock ? fetchMockJobs("parcels", query) : (unwrap(await api.GET("/admin/parcels", { params: { query } })) as unknown as { items: RawJob[] }),
        ]);
        const hits: Hit[] = [];
        if (o.status === "fulfilled") hits.push(...o.value.items.map((x) => ({ key: `o${x.id}`, title: `${tt("admin.orders.serviceName.orders")} ${orderRef(x.number)}`, sub: tt(`orders.status.${x.status}`), href: `/orders/${x.number}` })));
        if (r.status === "fulfilled") hits.push(...(r.value.items as RawJob[]).map((x) => ({ key: `r${x.id}`, title: `${tt("admin.orders.serviceName.rides")} ${orderRef(x.number)}`, sub: x.customerName ?? undefined, href: `/orders?q=${x.number}` })));
        if (p.status === "fulfilled") hits.push(...(p.value.items as RawJob[]).map((x) => ({ key: `p${x.id}`, title: `${tt("admin.orders.serviceName.parcels")} ${orderRef(x.number)}`, sub: x.customerName ?? undefined, href: `/orders?q=${x.number}` })));
        return hits;
      };
      const customers = async (): Promise<Hit[]> => {
        const r = mock ? await customerMocks.list(q) : (unwrap(await api.GET("/admin/customers", { params: { query: { q, limit: 8 } } })) as unknown as { items: AdminCustomer[] });
        return r.items.map((c) => ({ key: c.id, title: c.fullName ?? c.phone, sub: c.phone, href: `/customers/${c.id}` }));
      };
      // قائمة المناديب لا تدعم البحث في الـ API: نبحث في أول 100.
      const drivers = async (): Promise<Hit[]> => {
        const r = mock ? await driverMocks.list() : (unwrap(await api.GET("/admin/drivers", { params: { query: { limit: 100 } } })) as unknown as { items: AdminDriver[] });
        return r.items
          .filter((d) => (d.fullName ?? "").toLowerCase().includes(term) || (digits.length >= 3 && d.phone.replace(/\D/g, "").includes(digits)))
          .slice(0, 8)
          .map((d) => ({ key: d.id, title: d.fullName ?? d.phone, sub: d.phone, href: `/drivers/${d.id}` }));
      };
      const stores = async (): Promise<Hit[]> => {
        const r = mock ? await storeMocks.list(q) : (unwrap(await api.GET("/admin/stores", { params: { query: { q, limit: 8 } as never } })) as unknown as { items: { id: string; nameAr: string; ownerPhone?: string }[] });
        return r.items.slice(0, 8).map((s) => ({ key: s.id, title: s.nameAr, sub: s.ownerPhone, href: `/merchants?q=${encodeURIComponent(s.nameAr)}` }));
      };
      const [a, b, c, d] = await Promise.allSettled([jobs(), customers(), drivers(), stores()]);
      const v = (x: PromiseSettledResult<Hit[]>) => (x.status === "fulfilled" ? x.value : []);
      return { jobs: v(a), customers: v(b), drivers: v(c), stores: v(d) };
    },
  });

  const total = res.data ? Object.values(res.data).reduce((n, g) => n + g.length, 0) : 0;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={q ? t("titleFor", { q }) : t("title")} />
      {!q ? (
        <Card><EmptyState title={t("hint")} /></Card>
      ) : res.isPending ? (
        <Card><LoadingState rows={4} columns={2} /></Card>
      ) : total === 0 ? (
        <Card><EmptyState title={t("none", { q })} /></Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {(["jobs", "customers", "drivers", "stores"] as const).map((g) =>
            res.data![g].length ? (
              <Group key={g} title={t(`group.${g}`)}>
                {res.data![g].map((h) => (
                  <li key={h.key}>
                    {h.href ? (
                      <Link href={h.href} className="flex items-center justify-between gap-3 border-b border-black/5 py-2.5 last:border-0 hover:text-link">
                        <span className="font-semibold">{h.title}</span>
                        {h.sub && <span dir="auto" className="text-caption text-muted">{h.sub}</span>}
                      </Link>
                    ) : (
                      <span>{h.title}</span>
                    )}
                  </li>
                ))}
              </Group>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-2" role="region" aria-label={title}>
      <CardTitle>{title}</CardTitle>
      <ul className="flex flex-col">{children}</ul>
    </Card>
  );
}
