import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../lib/cn";

export const buttonVariants = cva(
  "inline-flex min-h-btn-md items-center justify-center gap-2 rounded-md px-4 text-button font-bold ms-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:bg-disabled-bg disabled:text-disabled",
  {
    variants: {
      variant: {
        /** الزر الأساسي أسود حسب هوية "الانطلاق" */
        primary: "bg-primary text-primary-fg hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-e2",
        /** زر العلامة البرتقالي، والنص فوقه أسود دائمًا */
        brand: "bg-brand text-brand-fg hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-e2",
        outline: "border border-border bg-surface text-text hover:bg-surface-muted",
        ghost: "text-text hover:bg-surface-muted",
        danger: "bg-danger text-white hover:opacity-90",
      },
      size: {
        sm: "min-h-btn-sm px-3 text-label",
        md: "",
        lg: "min-h-btn-lg px-6",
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
