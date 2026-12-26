// Server and test entry point: registers every message. Client components use
// useLocale, lib/locales.mjs and lib/activity-type-labels.mjs instead.
import { registerMessages } from "./message-store.mjs";
import { catalogs } from "./messages/index.mjs";

for (const [locale, areas] of Object.entries(catalogs)) {
  for (const messages of Object.values(areas)) registerMessages(locale, messages);
}

export * from "./locales.mjs";
export { localeMessages, translate } from "./message-store.mjs";
export { translateActivityType } from "./activity-type-labels.mjs";
