"use client";

import { ActionIcon } from "./Icons";
import { useLocale } from "./LocaleProvider";
import Dialog, { DialogDescription, DialogTitle } from "./ui/Dialog";
import styles from "./share-trip.module.css";

export default function ShareTripDialog({ minutes, copying, copied, error, onClose, onSubmit, onMinutesChange }) {
  const { t } = useLocale();
  return <Dialog onClose={onClose} pending={copying} overlayClassName={styles.overlay}>
    <section className={styles.dialog}>
      <div className={styles.dialogHead}>
        <div>
          <DialogTitle asChild><h2>{t("share.title")}</h2></DialogTitle>
          <DialogDescription>{t("share.description")}</DialogDescription>
        </div>
        <button type="button" className={styles.close} onClick={onClose} disabled={copying} aria-label={t("common.close")}><ActionIcon name="close" /></button>
      </div>
      <form onSubmit={onSubmit}>
        <label className={styles.linkLabel} htmlFor="share-minutes">{t("share.minutesLabel")}</label>
        <input id="share-minutes" type="number" inputMode="numeric" min="1" max="60" step="1" required value={minutes} onChange={(event) => onMinutesChange(event.target.value)} disabled={copying} />
        <p className={styles.hint}>{t("share.minutesHint")}</p>
        <button type="submit" className={`${styles.copy} ${copied ? styles.copySuccess : ""}`} disabled={copying} aria-live="polite">
          {copying ? <span className={styles.spinner} aria-hidden="true" /> : <ActionIcon name={copied ? "check" : "copy"} />}
          <span>{copying ? t("share.copying") : copied ? t("share.copied") : t("share.copyLink")}</span>
        </button>
      </form>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
  </Dialog>;
}
