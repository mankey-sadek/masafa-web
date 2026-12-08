import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../lib/cn";

export const buttonVariants = cva(
  "inline-flex min-h-btn-md items-center justify-center gap-2 rounded-full px-5 text-button font-bold ms-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:bg-disabled-bg disabled:text-disabled",
  {
    variants: {
      variant: {
        /** الزر الأساسي أسود حسب هوية "الانطلاق" */
        primary: "ms-gloss bg-primary text-primary-fg hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-e2",
        /** زر العلامة البرتقالي، والنص فوقه أسود دائمًا */
        brand: "ms-gloss bg-brand text-brand-fg hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-e2",
        outline: "ms-glass-flat text-text hover:bg-white/80",
        ghost: "text-text hover:bg-white/50",
        danger: "bg-danger text-white hover:opacity-90",
      },
      size: {
        sm: "min-h-btn-sm px-4 text-label",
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
