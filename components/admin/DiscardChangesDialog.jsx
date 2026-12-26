"use client";

import { useRef } from "react";
import { useLocale } from "../LocaleProvider";
import Button from "../ui/Button";
import Dialog, { DialogDescription, DialogTitle } from "../ui/Dialog";
import contributionsStyles from "../../src/styles/contributions.module.css";
import scheduleEditorStyles from "../../src/styles/schedule-editor.module.css";

export default function DiscardChangesDialog({ message, onKeep, onDiscard }) {
  const { t } = useLocale();
  const safeActionRef = useRef(null);
  return (
    <Dialog
      onClose={onKeep}
      initialFocusRef={safeActionRef}
      overlayClassName={`${contributionsStyles["suggestion-overlay"]} discard-overlay`}
      aria-describedby="discard-dialog-copy"
    >
      <section className={scheduleEditorStyles["discard-dialog"]}>
        <DialogTitle asChild>
          <h2>{t("adminExtra.message230")}</h2>
        </DialogTitle>
        <DialogDescription asChild>
          <p id="discard-dialog-copy">
            {message} {t("adminExtra.message231")}
          </p>
        </DialogDescription>
        <div className={scheduleEditorStyles["discard-dialog-actions"]}>
          <Button
            type="button"
            variant="primary"
            onClick={onKeep}
            ref={safeActionRef}
          >
            {t("adminExtra.message232")}
          </Button>
          <Button type="button" variant="danger" onClick={onDiscard}>
            {t("adminExtra.message233")}
          </Button>
        </div>
      </section>
    </Dialog>
  );
}
