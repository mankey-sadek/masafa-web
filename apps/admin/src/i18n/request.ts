import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import ar from "@masafa/i18n/messages/ar.json";
import en from "@masafa/i18n/messages/en.json";
import { routing } from "./routing";

const messages = { ar, en } as const;

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return { locale, messages: messages[locale] };
});
