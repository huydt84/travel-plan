"use client";

import Link from "next/link";
import { useEffect } from "react";
import { signIn } from "../lib/auth-client.mjs";
import { deleteOfflineTrip } from "../lib/offline-trip.mjs";
import LanguageSwitcher from "./LanguageSwitcher";
import ViewerMenu from "./ViewerMenu";
import { TypeIcon } from "./Icons";
import { useLocale } from "./LocaleProvider";
import styles from "../src/styles/trip-access.module.css";

export default function TripAccessState({ state, viewer = null, localPersonaSwitcher = false }) {
  const { t } = useLocale();
  const signedOut = state === "signed-out";
  // The session ended or the last trip is gone, so no copy may stay on this device.
  useEffect(() => { deleteOfflineTrip().catch(() => {}); }, []);
  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}><TypeIcon type="Transit" /><span>Travel Plan</span></Link>
        <div className={styles.utilities}>
          <LanguageSwitcher />
          {viewer && <ViewerMenu viewer={viewer} />}
          {!viewer && localPersonaSwitcher && <Link href="/dev/personas">Test personas</Link>}
        </div>
      </header>
      <section className={`${styles.stage} ${signedOut ? styles.signedOutStage : ""}`}>
        <div className={styles.contentRow}>
          <div className={styles.copy}>
            <h1>{signedOut ? t("visibility.accessTitle") : t("visibility.emptyTitle")}</h1>
            <p>{signedOut ? t("visibility.accessIntro") : t("visibility.emptyDescription")}</p>
            {!signedOut && (
              <div className={styles.actions}>
                <Link className={styles.primary} href="/trips/manage?create=1">{t("visibility.createTrip")}</Link>
                <Link className={styles.secondary} href="/requests">{t("visibility.sendRequest")}</Link>
              </div>
            )}
          </div>
          {signedOut && (
            <aside className={styles.authPanel} aria-label={t("visibility.privateLabel")}>
              <p>{t("visibility.accessPrivacy")}</p>
              <div className={styles.actions}>
                <button type="button" onClick={() => signIn("google", { redirectTo: "/" })}>
                  {t("common.loginGoogle")}
                </button>
              </div>
            </aside>
          )}
        </div>
        <div className={styles.routeLine} aria-hidden="true"><span /><span /><span /></div>
      </section>
    </main>
  );
}
