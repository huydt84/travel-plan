"use client";

import dynamic from "next/dynamic";
import { registerMessages } from "../../lib/message-store.mjs";

// Messages are split by locale and by the interface that uses them, so a page
// downloads one language of what it shows. scripts/message-areas.test.mjs checks
// that every message a screen can show is in an area it loads.
const locales = {};
const loaded = new Set();
const requested = new Set(["core"]);

export const localeGates = {
  vi: dynamic(() => import("./vi")),
  en: dynamic(() => import("./en")),
  ja: dynamic(() => import("./ja")),
};
const localeImporters = {
  vi: () => import("./vi"),
  en: () => import("./en"),
  ja: () => import("./ja"),
};

export const registerLocale = (locale, areas) => { locales[locale] = areas; };

function MessagesReady({ children }) {
  return children;
}
export const ready = (locale, area) => (module) => {
  registerMessages(locale, module.default);
  loaded.add(`${locale}/${area}`);
  return MessagesReady;
};

export const areaGate = (locale, area) => locales[locale].gates[area];

export const hasLoadedMessages = (locale, areas) =>
  areas.every((area) => loaded.has(`${locale}/${area}`));

export const requestAreas = (areas) => {
  for (const area of areas) requested.add(area);
};

export const loadMessages = async (locale, areas) => {
  requestAreas(areas);
  if (!locales[locale]) await localeImporters[locale]();
  await Promise.all(areas
    .filter((area) => !loaded.has(`${locale}/${area}`))
    .map((area) => locales[locale].importers[area]().then(ready(locale, area))));
};

/** Everything loaded so far, in another locale: what a language switch needs. */
export const loadLocale = (locale) => loadMessages(locale, [...requested]);
