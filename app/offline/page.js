import { LocaleProvider } from "../../components/LocaleProvider";
import { OfflineTrip } from "../../components/screens";
import { normalizeLocale, translate } from "../../lib/i18n.mjs";

// The page is saved without cookies, so its language comes with the request.
export async function generateMetadata({ searchParams }) {
  return { title: translate(normalizeLocale((await searchParams).locale), "offline.title"), robots: { index: false } };
}

export default async function OfflinePage({ searchParams }) {
  return <LocaleProvider initialLocale={normalizeLocale((await searchParams).locale)}><OfflineTrip /></LocaleProvider>;
}
