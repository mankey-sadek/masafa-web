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
    <div className={cn("flex items-center gap-2 font-bold text-text", compact ? "text-body-lg" : "h-16 px-6 text-h3")}>
      <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-brand text-brand-fg">م</span>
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
                "flex min-h-10 items-center gap-2.5 rounded-[12px] px-3 text-label font-medium text-muted transition-colors hover:bg-white/50 hover:text-text [&_svg]:shrink-0",
                active && "bg-[var(--ms-tint-active)] font-semibold text-link hover:bg-[var(--ms-tint-active)]",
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
      <aside className="ms-glass fixed inset-y-3 start-3 z-20 hidden w-64 overflow-y-auto rounded-[var(--ms-radius-sidebar)] lg:block">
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

      <div className="relative z-10 lg:ps-[calc(16rem+12px)]">
        <header className="ms-glass-flat sticky top-3 z-30 mx-3 flex h-14 items-center gap-3 rounded-full px-3 lg:mx-6 lg:px-5">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label={menuLabel} aria-expanded={open} onClick={() => setOpen(true)}>
            <Menu aria-hidden size={22} strokeWidth={1.8} />
          </Button>
          <span className="lg:hidden"><Brand title={title} compact /></span>
          {headerStart && <div className="hidden min-w-0 flex-1 md:block md:max-w-sm">{headerStart}</div>}
          <div className="ms-auto flex min-w-0 items-center gap-2">{headerEnd}</div>
        </header>
        <main className="p-4 lg:px-8 lg:py-6">{children}</main>
      </div>
    </div>
  );
}
