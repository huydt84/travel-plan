"use client";

import { useMemo, useRef, useState } from "react";
import { delayFingerprint, DELAY_OPTIONS, planScheduleDelay } from "../lib/schedule-delay.mjs";
import { useLocale } from "./LocaleProvider";
import Button from "./ui/Button";
import Dialog, { DialogDescription, DialogTitle } from "./ui/Dialog";
import contributionsStyles from "../src/styles/contributions.module.css";
import styles from "./ScheduleDelayDialog.module.css";

export default function ScheduleDelayDialog({ plan, now, onClose, onSave }) {
  const { t } = useLocale();
  const [minutes, setMinutes] = useState(30);
  const [skipIds, setSkipIds] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const firstOptionRef = useRef(null);
  const clock = Math.floor(now.getTime() / 60_000) * 60_000;
  const result = useMemo(
    () => planScheduleDelay({ plan, now: clock, minutes, skipIds }),
    [plan, clock, minutes, skipIds],
  );
  const titles = new Map(result?.rows.map((row) => [row.id, row.item.title]));
  const canSave = Boolean(result && !result.conflicts.length && !pending);

  const save = async (event) => {
    event.preventDefault();
    if (!canSave) return;
    setPending(true);
    setError("");
    try {
      await onSave({ minutes, skipIds: result.skipIds, preview: delayFingerprint(result) });
    } catch (requestError) {
      setError(t(requestError.code === "SCHEDULE_DELAY_STALE" ? "delay.stale" : "delay.error"));
      setPending(false);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      pending={pending}
      initialFocusRef={firstOptionRef}
      overlayClassName={`${contributionsStyles["suggestion-overlay"]} ${styles.overlay}`}
      aria-describedby="schedule-delay-description"
    >
      <form className={styles.dialog} onSubmit={save}>
        <header>
          <DialogTitle asChild><h2>{t("delay.title")}</h2></DialogTitle>
          <DialogDescription asChild>
            <p id="schedule-delay-description">
              {!result ? t("delay.nothing") : t(result.target.mode === "active" ? "delay.fromCurrent" : "delay.fromNext", { title: result.target.item.title })}
            </p>
          </DialogDescription>
          <fieldset className={styles.options} disabled={pending || !result}>
            <legend>{t("delay.howLate")}</legend>
            {DELAY_OPTIONS.map((option) => (
              <label key={option}>
                <input
                  ref={option === minutes ? firstOptionRef : undefined}
                  type="radio"
                  name="delay-minutes"
                  value={option}
                  checked={minutes === option}
                  onChange={() => setMinutes(option)}
                />
                <span>{t("delay.minutes", { count: option })}</span>
              </label>
            ))}
          </fieldset>
        </header>

        {result && <ol className={styles.rows} aria-label={t("delay.preview")}>
          {result.rows.map((row, index) => (
            <li key={row.id} data-state={row.skipped ? "skipped" : row.lateBy ? "late" : row.changed ? "changed" : undefined}>
              <div className={styles.times}>
                {row.changed && <del aria-label={t("delay.before", { time: `${row.item.start}–${row.item.end}` })}>{row.item.start}–{row.item.end}</del>}
                <strong>{row.after.start}–{row.after.end}</strong>
              </div>
              <div className={styles.stop}>
                <strong>{row.item.title}</strong>
                {(row.fixed || row.shortenedBy > 0 || row.skipped) && <small>
                  {row.skipped ? t("delay.skipped")
                    : row.shortenedBy > 0 ? t("delay.shortened", { count: row.shortenedBy })
                      : t("delay.fixed")}
                </small>}
                {row.lateBy > 0 && <small className={styles.late}>{t("delay.lateBy", { count: row.lateBy })}</small>}
              </div>
              {index > 0 && <button
                type="button"
                disabled={pending}
                aria-pressed={row.skipped}
                aria-label={t(row.skipped ? "delay.keepNamed" : "delay.skipNamed", { title: row.item.title })}
                onClick={() => setSkipIds((current) => row.skipped ? current.filter((id) => id !== row.id) : [...current, row.id])}
              >{t(row.skipped ? "delay.keep" : "delay.skip")}</button>}
            </li>
          ))}
        </ol>}

        <footer>
          <div aria-live="polite">
            {result?.conflicts.map((conflict) => <p className={styles.conflict} key={conflict.id}>
              {t(conflict.reason === "late" ? "delay.conflictLate" : "delay.conflictTripEnd", { title: titles.get(conflict.id), count: conflict.minutes })}
            </p>)}
            {result && !result.conflicts.length && <p className={styles.fits}>{t("delay.fits")}</p>}
          </div>
          {error && <p className={styles.conflict} role="alert">{error}</p>}
          <div className={styles.actions}>
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>{t("common.cancel")}</Button>
            <Button type="submit" variant="primary" disabled={!canSave}>{t(pending ? "delay.saving" : "delay.save")}</Button>
          </div>
        </footer>
      </form>
    </Dialog>
  );
}
