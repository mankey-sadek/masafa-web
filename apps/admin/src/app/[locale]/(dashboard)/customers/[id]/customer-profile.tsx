"use client";

import { unwrap, type AdminCustomer, type AdminCustomerDetail } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, ErrorState, LoadingState, PageHeader, Segmented, StatCard } from "@masafa/ui";
import { formatMoney } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, Home, MapPin, Wallet, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { GoodwillCredit } from "@/components/goodwill-credit";
import { AccountLog, Avatar, Crumbs, JobsTable, TicketsTable, useProfileJobs } from "@/components/profile-bits";
import { accountMocks, type Account } from "../../roles/accounts";
import { AccountStatus } from "../customers-view";
import { customerMocks } from "../mock-customers";
import { CustomerWalletCard } from "./customer-wallet";

type Tab = "jobs" | "tickets" | "log";

/** التصميم A20: ملف العميل (البطاقة، العناوين، 4 مؤشرات، تبويبات الطلبات والتذاكر وسجل الحساب) مع إضافة رصيد وإيقاف الحساب. */
export function CustomerProfile({ id }: { id: string }) {
  const t = useTranslations();
  const c = useTranslations("admin.customers");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [tab, setTab] = useState<Tab>("jobs");
  const [panel, setPanel] = useState<"credit" | "block" | null>(null);
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  const q = useQuery({
    queryKey: ["admin", "customer", id, mock],
    queryFn: async (): Promise<AdminCustomerDetail & { ratingCount?: number }> =>
      mock ? customerMocks.get(id) : (unwrap(await api.GET("/admin/customers/{id}", { params: { path: { id } } })) as unknown as AdminCustomerDetail),
  });
  // عدد الطلبات وإجمالي الإنفاق بيرجعوا في البحث بس
  const summary = useQuery({
    enabled: Boolean(q.data),
    queryKey: ["admin", "customer-summary", id, mock],
    queryFn: async (): Promise<(AdminCustomer & { ordersCount?: number | null; totalSpent?: number | null }) | null> => {
      const r = mock ? await customerMocks.list(q.data!.phone) : (unwrap(await api.GET("/admin/customers", { params: { query: { q: q.data!.phone, limit: 5 } } })) as unknown as { items: AdminCustomer[] });
      return (r.items.find((x) => x.id === id) as never) ?? null;
    },
  });
  const account = useQuery({
    queryKey: ["admin", "account", id, mock],
    queryFn: async (): Promise<Account | null> => (mock ? accountMocks.get(id) : (unwrap(await api.GET("/admin/accounts/{id}", { params: { path: { id } } })) as unknown as Account)),
  });
  const jobs = useProfileJobs({ customerId: id });

  if (q.isPending) return <Card><LoadingState rows={6} columns={3} /></Card>;
  if (q.isError) return <Card><ErrorState onRetry={() => q.refetch()} error={q.error} /></Card>;
  const d = q.data;
  const name = d.fullName ?? d.phone;
  const cancelled = (jobs.data ?? []).filter((j) => j.status === "CANCELLED").length;
  const cancelRate = jobs.data?.length ? Math.round((cancelled / jobs.data.length) * 100) : null;
  const active = account.data?.isActive ?? true;
  const date = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium" });
  const last = jobs.data?.[0]?.createdAt;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={name}
        subtitle={<Crumbs parent={t("admin.nav.customers")} href="/customers" current={name} />}
        actions={
          <>
            <Button variant="outline" onClick={() => setPanel((p) => (p === "credit" ? null : "credit"))} aria-expanded={panel === "credit"}>
              <Wallet className="size-[18px]" aria-hidden />{t("admin.customerProfile.addCredit")}
            </Button>
            <Button variant={active ? "danger" : "outline"} onClick={() => setPanel((p) => (p === "block" ? null : "block"))} aria-expanded={panel === "block"}>
              <X className="size-[18px]" aria-hidden />{active ? t("admin.customerProfile.suspend") : c("unblock")}
            </Button>
          </>
        }
      />
      {panel && (
        <Card className="ms-screen-enter flex flex-col gap-2" role="region" aria-label={panel === "credit" ? t("admin.goodwill.title") : c("account")}>
          <CardTitle>{panel === "credit" ? t("admin.goodwill.title") : c("account")}</CardTitle>
          {panel === "credit" ? (<><p className="text-caption text-muted">{t("admin.goodwill.hint")}</p><GoodwillCredit customerId={id} onDone={() => setPanel(null)} /></>) : <AccountStatus id={id} />}
        </Card>
      )}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="flex flex-col gap-5 xl:order-none">
          <Card className="flex flex-col items-center gap-2 text-center">
            <Avatar name={name} />
            <span className="text-[20px] font-bold">{name}</span>
            <span dir="ltr" className="text-muted">{d.phone}</span>
            <Badge tone={active ? "success" : "danger"}>{active ? c("active") : c("blocked")}</Badge>
            <dl className="mt-2 grid w-full grid-cols-[1fr_auto] gap-y-2 text-start text-[14px]">
              <dt className="text-muted">{t("admin.customerProfile.joined")}</dt><dd>{date.format(new Date(d.createdAt))}</dd>
              <dt className="text-muted">{t("admin.customerProfile.language")}</dt><dd>{d.locale === "en" ? "English" : "العربية"}</dd>
              {d.email && (<><dt className="text-muted">{c("email")}</dt><dd dir="ltr">{d.email}</dd></>)}
              <dt className="text-muted">{t("admin.customerProfile.lastJob")}</dt><dd>{last ? date.format(new Date(last)) : "—"}</dd>
            </dl>
          </Card>
          <CustomerWalletCard id={id} />
          <Card className="flex flex-col gap-3" role="region" aria-label={c("addresses")}>
            <CardTitle>{c("addresses")}</CardTitle>
            {d.addresses.length === 0 ? (
              <p className="text-label text-muted">{c("noAddresses")}</p>
            ) : (
              <ul className="flex flex-col gap-2.5 text-[14px]">
                {d.addresses.map((a) => {
                  const Icon = /بيت|home/i.test(a.label) ? Home : /شغل|work/i.test(a.label) ? Briefcase : MapPin;
                  return (
                    <li key={a.id} className="flex items-start gap-2">
                      <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                      <span><b>{a.label}</b> · {[a.street, a.area].filter(Boolean).join("، ")}{a.isDefault && <> <Badge tone="brand">{c("default")}</Badge></>}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <div className="ms-stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label={t("admin.customerProfile.orders")} value={summary.data?.ordersCount != null ? nf.format(summary.data.ordersCount) : summary.isPending ? "…" : "—"} hint={t("admin.customerProfile.sinceJoin")} />
            <StatCard label={t("admin.customerProfile.spent")} value={summary.data?.totalSpent != null ? formatMoney(summary.data.totalSpent, locale) : summary.isPending ? "…" : "—"} />
            <StatCard label={t("admin.customerProfile.cancelRate")} value={cancelRate != null ? `${nf.format(cancelRate)}٪` : jobs.isPending ? "…" : "—"} hint={t("admin.customerProfile.recent")} />
            <StatCard label={t("admin.customerProfile.rating")} value={d.rating > 0 ? d.rating.toFixed(1) : "—"} />
          </div>
          <Segmented
            className="w-fit"
            label={t("admin.customerProfile.tabs")}
            value={tab}
            onChange={setTab}
            options={(["jobs", "tickets", "log"] as const).map((v) => ({ value: v, label: t(`admin.customerProfile.tab.${v}`) }))}
          />
          {tab === "jobs" ? <JobsTable jobs={jobs.data ?? []} loading={jobs.isPending} error={jobs.isError && jobs.error} onRetry={() => jobs.refetch()} /> : tab === "tickets" ? <TicketsTable accountId={id} /> : <AccountLog target={id} />}
        </div>
      </div>
    </div>
  );
}
