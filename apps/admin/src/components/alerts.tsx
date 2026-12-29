"use client";

import { unwrap, type AdminDriversPage, type CursorPage, type OrderView } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { formatNumber, orderRef, thisMonth } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Bell, Bike, FileText, HelpCircle, ShoppingBag } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { driverMocks } from "@/app/[locale]/(dashboard)/drivers/mock-drivers";
import { DEBT_LIMIT, financeMocks } from "@/app/[locale]/(dashboard)/finance/mock-finance";
import type { Settlement } from "@/app/[locale]/(dashboard)/finance/settlements";
import { storeMocks } from "@/app/[locale]/(dashboard)/merchants/mock-stores";
import { dispatchMocks, type DispatchAlert } from "@/app/[locale]/(dashboard)/dispatch/mock-dispatch";
import { useAlertSound } from "@/lib/use-alert-sound";
import { useDesktopNotice } from "@/lib/use-desktop-notice";
import { fetchMockOrders } from "@/app/[locale]/(dashboard)/orders/mock-orders";
import { supportMocks } from "@/app/[locale]/(dashboard)/support/mock-support";

const LATE_MS = 15 * 60_000;
const NEAR_LIMIT = 0.9;
export type AlertKind = "stalled" | "late" | "debt" | "review" | "ticket" | "store";
export interface AdminAlert { id: string; kind: AlertKind; urgent: boolean; title: string; sub: string; href: string; at: string | null }

interface Ticket { id: string; subject: string; priority?: string; status: string; createdAt: string; userName?: string | null }
interface Store { id: string; nameAr: string; type: string; status: string; createdAt: string }

/**
 * تنبيهات الأدمن (التصميم A22) محسوبة من البيانات الموجودة: طلبات متأخرة 15 دقيقة عن وقت التجهيز،
 * مناديب قربوا من حد المديونية، مناديب بانتظار المراجعة، تذاكر عالية الأولوية مفتوحة، ومتاجر جديدة مسودة.
 */
export function useAdminAlerts() {
  const t = useTranslations("admin.alerts");
  const locale = useLocale();
  const { api, mock } = useApi();
  // طلب عدّى 3 دقايق من غير سائق: محتاج تصرف سريع، فالاستطلاع كل 15 ثانية حتى والتبويب في الخلفية.
  const stalled = useQuery({
    queryKey: ["admin", "alerts", "stalled", mock],
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
    queryFn: async (): Promise<DispatchAlert[]> =>
      (mock ? await dispatchMocks.alerts() : (unwrap(await api.GET("/admin/dispatch/alerts")) as unknown as { items: DispatchAlert[] })).items,
  });
  const late = useQuery({
    queryKey: ["admin", "alerts", "late", mock],
    refetchInterval: 60_000,
    queryFn: async (): Promise<OrderView[]> => {
      const page = mock
        ? await fetchMockOrders({ status: "ACCEPTED", limit: 50 })
        : (unwrap(await api.GET("/admin/orders", { params: { query: { status: "ACCEPTED", limit: 50 } } })) as unknown as CursorPage<OrderView>);
      return page.items.filter((o) => o.estimatedReadyAt && Date.now() - new Date(o.estimatedReadyAt).getTime() > LATE_MS);
    },
  });
  const review = useQuery({
    queryKey: ["admin", "alerts", "review", mock],
    refetchInterval: 5 * 60_000,
    queryFn: async () => (mock ? await driverMocks.list("UNDER_REVIEW") : (unwrap(await api.GET("/admin/drivers", { params: { query: { status: "UNDER_REVIEW", limit: 100 } } })) as unknown as AdminDriversPage)).items,
  });
  const tickets = useQuery({
    queryKey: ["admin", "alerts", "tickets", mock],
    refetchInterval: 60_000,
    queryFn: async (): Promise<Ticket[]> =>
      (mock ? await supportMocks.list({ status: "OPEN" }, "") : (unwrap(await api.GET("/admin/support/tickets", { params: { query: { status: "OPEN", limit: 100 } } })) as unknown as { items: Ticket[] })).items as Ticket[],
  });
  const debt = useQuery({
    queryKey: ["admin", "alerts", "debt", mock],
    refetchInterval: 5 * 60_000,
    queryFn: async (): Promise<Settlement[]> =>
      mock
        ? (await financeMocks.settlements("DRIVER")).items
        : (unwrap(await api.GET("/admin/settlements", { params: { query: { ownerType: "DRIVER", ...thisMonth(), limit: 100 } } })) as unknown as { items: Settlement[] }).items,
  });
  const stores = useQuery({
    queryKey: ["admin", "alerts", "stores", mock],
    refetchInterval: 5 * 60_000,
    queryFn: async (): Promise<Store[]> =>
      (mock ? await storeMocks.list("", "DRAFT") : (unwrap(await api.GET("/admin/stores", { params: { query: { status: "DRAFT", limit: 20 } } })) as unknown as { items: Store[] })).items as Store[],
  });

  const nearDebt = (debt.data ?? []).filter((s) => (s.cashDebtNow ?? 0) >= DEBT_LIMIT * NEAR_LIMIT);
  const urgentTickets = (tickets.data ?? []).filter((x) => x.priority === "HIGH");
  const oldestReview = (review.data ?? []).map((d) => (d as { createdAt?: string }).createdAt).filter(Boolean).sort()[0] ?? null;
  const items: AdminAlert[] = [
    ...(stalled.data ?? []).map((s) => ({
      id: `stalled:${s.jobId}`, kind: "stalled" as const, urgent: true,
      title: t("stalled", { ref: s.number == null ? "" : orderRef(s.number) }),
      sub: t("stalledSub", { store: s.storeName ?? "—", n: formatNumber(s.refusals, locale) }),
      href: s.number == null ? "/dispatch" : `/orders/${s.number}`, at: s.waitingSince,
    })),
    ...(late.data ?? []).map((o) => ({
      id: `late:${o.id}`, kind: "late" as const, urgent: true,
      title: t("late", { ref: orderRef(o.number), min: formatNumber(Math.round((Date.now() - new Date(o.estimatedReadyAt!).getTime()) / 60_000), locale) }),
      sub: t("lateSub"), href: `/orders/${o.number}`, at: o.estimatedReadyAt,
    })),
    ...(nearDebt.length ? [{ id: `debt:${nearDebt.length}`, kind: "debt" as const, urgent: true, title: t("debt", { n: nearDebt.length }), sub: t("debtSub"), href: "/finance", at: null }] : []),
    ...((review.data ?? []).length ? [{ id: `review:${review.data!.length}`, kind: "review" as const, urgent: false, title: t("review", { n: review.data!.length }), sub: t("reviewSub"), href: "/drivers", at: oldestReview }] : []),
    ...urgentTickets.map((x) => ({ id: `ticket:${x.id}`, kind: "ticket" as const, urgent: true, title: t("ticket"), sub: `«${x.subject}»`, href: `/support?ticket=${x.id}`, at: x.createdAt })),
    ...(stores.data ?? []).map((s) => ({ id: `store:${s.id}`, kind: "store" as const, urgent: false, title: t("store"), sub: s.nameAr, href: "/merchants", at: s.createdAt })),
  ];
  return { items, loading: late.isPending || review.isPending || tickets.isPending };
}

const ICON: Record<AlertKind, { Icon: typeof Bell; cls: string }> = {
  stalled: { Icon: Bike, cls: "bg-danger-bg text-danger" },
  late: { Icon: AlertCircle, cls: "bg-[#FEE2E2] text-[#B91C1C]" },
  debt: { Icon: Bike, cls: "bg-[#FEF3C7] text-[#B45309]" },
  review: { Icon: FileText, cls: "bg-[#DBEAFE] text-[#1D4ED8]" },
  ticket: { Icon: HelpCircle, cls: "bg-[#D1FAE5] text-[#047857]" },
  store: { Icon: ShoppingBag, cls: "bg-black/5 text-text" },
};
type Tab = "all" | "urgent" | "drivers" | "support";
const SEEN_KEY = "ms_alerts_seen";

/** جرس الإشعارات في الشريط العلوي مع القائمة المنسدلة (التصميم A22). */
export function AlertsBell() {
  const t = useTranslations("admin.alerts");
  const locale = useLocale();
  const { items } = useAdminAlerts();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [seen, setSeen] = useState<string[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { try { setSeen(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]")); } catch { /* */ } }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  const play = useAlertSound();
  const router = useRouter();
  const notice = useDesktopNotice();
  const { show } = notice;
  const rung = useRef<Set<string>>(new Set());
  useEffect(() => {
    const fresh = items.filter((i) => i.kind === "stalled" && !rung.current.has(i.id));
    if (!fresh.length) return;
    fresh.forEach((i) => {
      rung.current.add(i.id);
      show({ id: i.id, title: i.title, body: t("stalledNotice", { sub: i.sub }), onClick: () => router.push(i.href) });
    });
    play();
  }, [items, play, show, router, t]);
  const unread = items.filter((i) => !seen.includes(i.id));
  const markAll = () => { const ids = items.map((i) => i.id); setSeen(ids); localStorage.setItem(SEEN_KEY, JSON.stringify(ids)); };
  const shown = items.filter((i) => tab === "all" || (tab === "urgent" ? i.urgent : tab === "drivers" ? i.kind === "debt" || i.kind === "review" : i.kind === "ticket"));
  const rtf = new Intl.RelativeTimeFormat(locale === "ar" ? "ar-EG" : "en", { numeric: "auto", style: "short" });
  const ago = (iso: string | null) => {
    if (!iso) return "";
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (m < 1) return t("now");
    if (m < 60) return rtf.format(-m, "minute");
    if (m < 1440) return rtf.format(-Math.round(m / 60), "hour");
    return rtf.format(-Math.round(m / 1440), "day");
  };
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={unread.length ? t("bellN", { n: unread.length }) : t("title")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className="ms-glass relative inline-flex size-9 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-[var(--ms-focus)]"
      >
        <Bell aria-hidden size={18} strokeWidth={1.8} />
        {unread.length > 0 && <span aria-hidden className="absolute -end-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">{unread.length}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label={t("title")} className="ms-glass absolute end-0 top-11 z-40 flex w-[min(420px,calc(100vw-24px))] flex-col overflow-hidden rounded-card bg-white/90">
          <div className="flex items-center justify-between px-4 pb-2 pt-4">
            <span className="text-h3 font-bold">{t("title")}</span>
            <button type="button" onClick={markAll} className="text-label font-semibold text-link underline underline-offset-4">{t("markAll")}</button>
          </div>
          <div className="px-4 pb-2">
            <div role="tablist" className="ms-glass-flat flex rounded-full p-1">
              {(["all", "urgent", "drivers", "support"] as const).map((k) => (
                <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className="flex-1 rounded-full px-2 py-1.5 text-label font-medium aria-selected:bg-white aria-selected:font-semibold aria-selected:shadow-e1">
                  {k === "all" ? `${t("tab.all")} (${items.length})` : t(`tab.${k}`)}
                </button>
              ))}
            </div>
          </div>
          {notice.permission === "default" && (
            <button type="button" onClick={() => void notice.ask()} className="mx-4 mb-2 rounded-md bg-danger-bg px-3 py-2 text-start text-label font-semibold text-danger">{t("enableNotice")}</button>
          )}
          {notice.permission === "denied" && <p className="px-4 pb-2 text-caption text-muted">{t("noticeDenied")}</p>}
          <ul className="max-h-[60vh] overflow-y-auto">
            {shown.length === 0 && <li className="px-4 py-8 text-center text-label text-muted">{t("empty")}</li>}
            {shown.map((a) => {
              const { Icon, cls } = ICON[a.kind];
              return (
                <li key={a.id} className={seen.includes(a.id) ? "" : "bg-[rgba(52,211,153,.08)]"}>
                  <Link href={a.href} onClick={() => setOpen(false)} className="flex items-start gap-3 border-b border-black/5 px-4 py-3 hover:bg-black/[.03]">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-md ${cls}`}><Icon className="size-[18px]" aria-hidden /></span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-body font-bold">{a.title}</span>
                      <span className="truncate text-caption text-muted">{a.sub}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-muted">{ago(a.at)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link href="/settings" onClick={() => setOpen(false)} className="py-3 text-center text-body font-semibold text-link underline underline-offset-4">{t("settings")}</Link>
        </div>
      )}
    </div>
  );
}
