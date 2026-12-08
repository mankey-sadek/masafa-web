"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "../lib/cn";

export interface SegmentedOption<V extends string> {
  value: V;
  label: string;
}

/**
 * تحكم مقسم بنمط HIG: كبسولة زجاجية، والخيار المختار كبسولة بيضاء تنزلق بنابض.
 * يعمل كمجموعة أزرار راديو (radiogroup) للوصولية ولوحة المفاتيح.
 */
export function Segmented<V extends string>({ label, value, options, onChange, className }: { label: string; value: V; options: SegmentedOption<V>[]; onChange: (v: V) => void; className?: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [thumb, setThumb] = useState<{ start: number; width: number } | null>(null);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  useLayoutEffect(() => {
    const el = refs.current[index];
    if (!el?.parentElement) return;
    const parent = el.parentElement.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const rtl = getComputedStyle(el.parentElement).direction === "rtl";
    setThumb({ start: rtl ? parent.right - r.right : r.left - parent.left, width: r.width });
  }, [index, options.length]);
  const move = (d: number) => {
    const next = (index + d + options.length) % options.length;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("ms-glass-flat relative inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-full p-1", className)}
      onKeyDown={(e) => {
        const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
        if (e.key === "ArrowRight") move(rtl ? -1 : 1);
        if (e.key === "ArrowLeft") move(rtl ? 1 : -1);
      }}
    >
      {thumb && (
        <span
          aria-hidden
          className="ms-segment-thumb absolute inset-y-1 rounded-full bg-white shadow-e1"
          style={{ insetInlineStart: thumb.start, width: thumb.width }}
        />
      )}
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => { refs.current[i] = el; }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={cn(
            "relative z-10 min-h-9 rounded-full px-4 text-label font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-focus",
            o.value === value ? "text-text" : "text-muted hover:text-text",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** شريحة فلتر كبسولة؛ المختارة سوداء. */
export function FilterPill({ selected, children, onClick }: { selected: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "min-h-9 rounded-full px-4 text-label font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-focus",
        selected ? "bg-primary text-primary-fg" : "ms-glass-flat text-text hover:bg-white/80",
      )}
    >
      {children}
    </button>
  );
}
