"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

/** بحث الشريط العلوي (حبة زجاجية). Enter يرسل النص. */
export function HeaderSearch({ placeholder, label, defaultValue = "", onSearch }: { placeholder: string; label: string; defaultValue?: string; onSearch: (q: string) => void }) {
  const [q, setQ] = useState(defaultValue);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(q.trim());
  };
  return (
    <form role="search" onSubmit={submit} className="relative">
      <Search aria-hidden size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="h-9 w-full rounded-full border-0 bg-white/70 ps-9 pe-3 text-label shadow-[inset_0_0_0_1px_var(--ms-border)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-focus)]"
      />
    </form>
  );
}

/** دائرة صغيرة لأيقونة في الشريط العلوي (الجرس). */
export function HeaderIconLink({ children, label, href, Link, badge }: { children: ReactNode; label: string; href: string; Link: React.ComponentType<{ href: string; className?: string; "aria-label"?: string; children: ReactNode }>; badge?: number }) {
  return (
    <Link href={href} aria-label={label} className="relative inline-flex size-9 items-center justify-center rounded-full bg-white/70 text-text shadow-[inset_0_0_0_1px_var(--ms-border)] hover:bg-white">
      {children}
      {badge ? <span className="absolute -top-0.5 -end-0.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] font-bold leading-4 text-white">{badge > 9 ? "9+" : badge}</span> : null}
    </Link>
  );
}

/** دائرة الحساب السوداء بحرف أول، وتفتح قائمة صغيرة (الدور + تسجيل الخروج). */
export function AvatarMenu({ initial, label, children }: { initial: string; label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex size-9 items-center justify-center rounded-full bg-[#111] text-label font-bold text-white focus-visible:ring-2 focus-visible:ring-[var(--ms-focus)]"
      >
        {initial}
      </button>
      {open && (
        <div role="menu" className="ms-glass absolute end-0 top-11 z-40 flex min-w-48 flex-col gap-1 rounded-[16px] p-2 text-label">
          {children}
        </div>
      )}
    </div>
  );
}
