import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../lib/cn";

export const buttonVariants = cva(
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold ms-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:bg-disabled-bg disabled:text-disabled",
  {
    variants: {
      variant: {
        /** الزر الأساسي أسود حسب هوية "الانطلاق" */
        primary: "ms-gloss bg-primary text-primary-fg hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-e2",
        /** زر العلامة النعناعي، والنص فوقه أسود دائمًا */
        brand: "ms-gloss bg-brand text-brand-fg hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-e2",
        outline: "ms-glass-flat text-text hover:bg-white/80",
        ghost: "text-text hover:bg-white/50",
        danger: "bg-danger text-white hover:opacity-90",
        /** قبول (أخضر غامق، نص أبيض) */
        success: "ms-gloss bg-[#15803D] text-white hover:opacity-90",
        /** إجراء داخل صف جدول: رابط أخضر عريض (عرض، تعديل، إيقاف) كما في التصميم. */
        link: "!min-h-0 !px-0 text-[13px] font-bold text-link underline-offset-4 hover:underline",
      },
      size: {
        sm: "min-h-8 px-3.5 text-[13px]",
        md: "",
        lg: "min-h-btn-md px-6 text-button font-bold",
        icon: "w-touch min-h-touch px-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
