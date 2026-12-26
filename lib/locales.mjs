export const DEFAULT_LOCALE = "vi";

export const LOCALE_META = Object.freeze({
  vi: Object.freeze({ html: "vi", intl: "vi-VN", label: "Tiếng Việt", short: "VI" }),
  en: Object.freeze({ html: "en", intl: "en-US", label: "English", short: "EN" }),
  ja: Object.freeze({ html: "ja", intl: "ja-JP", label: "日本語", short: "JA" }),
});

export const LOCALE_COOKIE = "travel-plan-locale";
export const SUPPORTED_LOCALES = Object.freeze(Object.keys(LOCALE_META));

export const normalizeLocale = (value) => {
  if (typeof value !== "string") return DEFAULT_LOCALE;
  const normalized = value.toLowerCase().split("-")[0];
  return Object.hasOwn(LOCALE_META, normalized) ? normalized : DEFAULT_LOCALE;
};

export const getIntlLocale = (locale) => LOCALE_META[normalizeLocale(locale)].intl;
