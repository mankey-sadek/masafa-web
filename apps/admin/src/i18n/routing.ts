import { defaultLocale, locales } from "@masafa/i18n";
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
  // العربية هي الافتراضية دائمًا (لا نعتمد على لغة المتصفح)، والإنجليزية باختيار المستخدم.
  localeDetection: false,
});
