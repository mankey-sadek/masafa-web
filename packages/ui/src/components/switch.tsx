"use client";

import { cn } from "../lib/cn";

/** مفتاح تشغيل/إيقاف بأسلوب iOS (نعناعي عند التشغيل). 51×31 حسب HIG. في العربية (RTL) المقبض يسار = تشغيل ويمين = إيقاف، كما في iOS. */
export function Switch({ checked, onChange, label, disabled, className }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[var(--ms-focus)] disabled:opacity-50",
        checked ? "bg-[var(--ms-mint-500)]" : "bg-black/15",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,.2)] transition-transform duration-200 [transition-timing-function:cubic-bezier(.3,1.4,.6,1)]",
          checked ? "translate-x-[20px] rtl:-translate-x-[20px]" : "translate-x-0",
        )}
      />
    </button>
  );
}
