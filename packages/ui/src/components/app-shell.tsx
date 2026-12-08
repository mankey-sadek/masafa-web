"use client";

import { Menu } from "lucide-react";
import { useState, type ComponentType, type ReactNode } from "react";
import { cn } from "../lib/cn";
import { Button } from "./button";

export interface NavItem {
  href: string;
  label: string;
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
  headerEnd?: ReactNode;
  children: ReactNode;
}

/** علامة اللوحة: مربع برتقالي (نص أسود فوق البرتقالي) + اسم اللوحة. */
function Brand({ title, compact }: { title: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2 font-bold text-text", compact ? "text-body-lg" : "h-16 px-6 text-h3")}>
      <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-md bg-brand text-brand-fg">م</span>
      {title}
    </div>
  );
}

/**
 * الهيكل المشترك للوحتين: شريط جانبي على الكمبيوتر وقائمة منسدلة على الجوال.
 * يستخدم خصائص منطقية (start/end) ليعمل في RTL و LTR بدون تعديل.
 */
export function AppShell({ title, nav, activeHref, Link, menuLabel, headerEnd, children }: AppShellProps) {
  const [open, setOpen] = useState(false);
  const items = nav.filter((i) => i.visible !== false);

  const links = (
    <ul className="flex flex-col gap-1 p-3">
      {items.map((item) => {
        const active = activeHref === item.href || activeHref.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-touch items-center rounded-md px-3 text-body font-medium text-muted hover:bg-surface-muted hover:text-text",
                active && "bg-brand-soft font-semibold text-text hover:bg-brand-soft",
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="min-h-dvh bg-bg">
      <aside className="fixed inset-y-0 start-0 hidden w-64 overflow-y-auto border-e border-border bg-surface lg:block">
        <Brand title={title} />
        <nav>{links}</nav>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label={menuLabel} className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-72 max-w-[85vw] overflow-y-auto bg-surface shadow-xl">
            <Brand title={title} />
            <nav>{links}</nav>
          </aside>
        </div>
      )}

      <div className="lg:ps-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label={menuLabel} aria-expanded={open} onClick={() => setOpen(true)}>
            <Menu aria-hidden size={22} strokeWidth={1.8} />
          </Button>
          <span className="lg:hidden"><Brand title={title} compact /></span>
          <div className="ms-auto flex items-center gap-2">{headerEnd}</div>
        </header>
        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
