"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_LOCALE, getIntlLocale, LOCALE_COOKIE, LOCALE_META, normalizeLocale, SUPPORTED_LOCALES } from "../lib/locales.mjs";
import { translate } from "../lib/message-store.mjs";
import { loadLocale, localeGates } from "./messages/areas";
import { AreaGates } from "./messages/MessageArea";

const LocaleContext = createContext(null);
const CORE_AREAS = ["core"];

export function LocaleProvider({ initialLocale = DEFAULT_LOCALE, children }) {
  const [locale, setLocaleState] = useState(() => normalizeLocale(initialLocale));
  const requestedLocale = useRef(locale);

  const setLocale = useCallback(async (nextLocale) => {
    const next = normalizeLocale(nextLocale);
    requestedLocale.current = next;
    // Switch only once the messages for everything on screen have arrived.
    await loadLocale(next);
    if (requestedLocale.current !== next) return;
    setLocaleState(next);
    document.cookie = `${LOCALE_COOKIE}=${next}; Max-Age=31536000; Path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
    document.documentElement.lang = LOCALE_META[next].html;
    window.dispatchEvent(new CustomEvent("travel-plan:locale-change", { detail: { locale: next } }));
  }, []);

  useEffect(() => {
    document.documentElement.lang = LOCALE_META[locale].html;
  }, [locale]);

  const value = useMemo(() => ({
    locale,
    intlLocale: getIntlLocale(locale),
    locales: SUPPORTED_LOCALES,
    meta: LOCALE_META[locale],
    setLocale,
    t: (key, values) => translate(locale, key, values),
  }), [locale, setLocale]);

  // The gate of the first locale stays for good; setLocale loads the others.
  const [LocaleGate] = useState(() => localeGates[locale]);
  return <LocaleContext.Provider value={value}>
    <LocaleGate><AreaGates areas={CORE_AREAS} locale={locale}>{children}</AreaGates></LocaleGate>
  </LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useLocale must be used within LocaleProvider");
  return context;
}
