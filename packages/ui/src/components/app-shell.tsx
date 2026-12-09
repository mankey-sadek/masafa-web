"use client";

import { Menu } from "lucide-react";
import { useState, type ComponentType, type ReactNode } from "react";
import { cn } from "../lib/cn";
import { Button } from "./button";

export interface NavItem {
  href: string;
  label: string;
  /** أيقونة القسم (lucide بحجم 18) قبل الاسم. */
  icon?: ReactNode;
  /** يُخفى العنصر إن لم يملك المستخدم الصلاحية. الفحص الحقيقي في الخادم. */
  visible?: boolean;
}

type LinkComponent = ComponentType<{ href: string; className?: string; children: ReactNode; onClick?: () => void; "aria-current"?: "page" }>;

export interface AppShellProps {
  title: string;
  nav: NavItem[];
  activeHref: string;
  Link: LinkComponent;
  menuLabel: string;
  /** بداية الشريط العلوي (البحث). */
  headerStart?: ReactNode;
  headerEnd?: ReactNode;
  children: ReactNode;
}

/** علامة اللوحة: مربع نعناعي (نص أسود فوق النعناعي) + اسم اللوحة. */
function Brand({ title, compact }: { title: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2 font-bold text-text", compact ? "text-body-lg" : "h-14 px-4 text-[15px]")}>
      <span aria-hidden className="inline-flex size-[30px] shrink-0 items-center justify-center ms-gloss rounded-[8px] bg-[#111111] text-[var(--ms-mint-500)]">م</span>
      <span className={compact ? "hidden sm:inline" : undefined}>{title}</span>
    </div>
  );
}

/**
 * الهيكل المشترك للوحتين: شريط جانبي على الكمبيوتر وقائمة منسدلة على الجوال.
 * يستخدم خصائص منطقية (start/end) ليعمل في RTL و LTR بدون تعديل.
 */
export function AppShell({ title, nav, activeHref, Link, menuLabel, headerStart, headerEnd, children }: AppShellProps) {
  const [open, setOpen] = useState(false);
  const items = nav.filter((i) => i.visible !== false);

  const links = (
    <ul className="flex flex-col gap-0.5 p-3 pt-1">
      {items.map((item) => {
        const active = activeHref === item.href || activeHref.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-[14px] text-text transition-colors hover:bg-white/50 [&_svg]:size-[18px] [&_svg]:shrink-0",
                active && "bg-[rgba(52,211,153,.16)] font-semibold hover:bg-[rgba(52,211,153,.16)]",
              )}
            >
              {item.icon}
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="relative min-h-dvh bg-bg">
      <div className="ms-backdrop" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <aside className="ms-glass fixed inset-y-3 start-3 z-20 hidden w-60 overflow-y-auto rounded-[var(--ms-radius-sidebar)] lg:block">
        <Brand title={title} />
        <nav>{links}</nav>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label={menuLabel} className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="ms-glass absolute inset-y-3 start-3 w-72 max-w-[85vw] overflow-y-auto rounded-[var(--ms-radius-sidebar)]">
            <Brand title={title} />
            <nav>{links}</nav>
          </aside>
        </div>
      )}

      <div className="relative z-10 lg:ps-[calc(15rem+12px)]">
        <header className="relative z-30 flex h-14 items-center gap-2.5 px-3 pt-1 lg:px-7">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label={menuLabel} aria-expanded={open} onClick={() => setOpen(true)}>
            <Menu aria-hidden size={22} strokeWidth={1.8} />
          </Button>
          <span className="lg:hidden"><Brand title={title} compact /></span>
          {headerStart && <div className="hidden min-w-0 flex-1 md:block md:max-w-[320px]">{headerStart}</div>}
          <div className="ms-auto flex min-w-0 items-center gap-2">{headerEnd}</div>
        </header>
        {headerStart && <div className="px-3 pt-2 md:hidden">{headerStart}</div>}
        <main className="p-4 lg:px-7 lg:pb-6 lg:pt-3">{children}</main>
      </div>
    </div>
  );
}
