import { DEFAULT_LOCALE, normalizeLocale, SUPPORTED_LOCALES } from "./locales.mjs";

// Messages known to this runtime. The server registers every catalog (lib/i18n.mjs);
// the browser registers only the active locale's areas (components/messages).
// Nothing here may import a catalog, or all of them end up in the client bundle.
export const localeMessages = Object.fromEntries(SUPPORTED_LOCALES.map((locale) => [locale, {}]));

export const registerMessages = (locale, messages) => {
  Object.assign(localeMessages[locale], messages);
};

export const translate = (locale, key, values = {}) => {
  const language = normalizeLocale(locale);
  const template = Object.hasOwn(localeMessages[language], key) ? localeMessages[language][key]
    : Object.hasOwn(localeMessages[DEFAULT_LOCALE], key) ? localeMessages[DEFAULT_LOCALE][key] : key;
  return template.replace(/\{([^{}]+)\}/g, (placeholder, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : placeholder);
};

export const hasMessage = (key) =>
  SUPPORTED_LOCALES.some((locale) => Object.hasOwn(localeMessages[locale], key));

// Text can come from a locale the reader has since switched away from.
export const findMessageKey = (text, belongs = () => true) => {
  for (const locale of SUPPORTED_LOCALES) {
    for (const key of Object.keys(localeMessages[locale])) {
      if (localeMessages[locale][key] === text && belongs(key)) return key;
    }
  }
  return undefined;
};
