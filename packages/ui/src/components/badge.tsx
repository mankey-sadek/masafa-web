import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "../lib/cn";

const badgeVariants = cva("inline-flex h-[26px] flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-caption font-bold", {
  variants: {
    tone: {
      neutral: "bg-surface-muted text-muted",
      success: "bg-success-bg text-success",
      warning: "bg-warning-bg text-warning",
      danger: "bg-danger-bg text-danger",
      info: "bg-info-bg text-info",
      /** نعناعي ونص أسود (في الطريق) */
      brand: "bg-brand text-brand-fg",
      /** أسود (دور مدير) */
      dark: "bg-[#18181B] text-white",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {
  /** نقطة ملونة قبل النص كما في التصميم (افتراضيًا ظاهرة). */
  dot?: boolean;
}

/** شارة حالة: كبسولة بنقطة بلون النص (التصميم SW1/A03). */
export function Badge({ className, tone, dot = true, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone }), className)} {...props}>
      {dot && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
      {children}
    </span>
  );
}
