import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge لا يعرف أحجام الخط المخصصة في tokens (text-button، text-body…)،
 * فكان يعتبرها ألوانًا ويحذف لون النص قبلها (زر الدخول الأسود ظهر بنص أسود).
 */
const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: ["display", "h1", "h2", "h3", "body-lg", "body", "label", "caption", "button"] }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
