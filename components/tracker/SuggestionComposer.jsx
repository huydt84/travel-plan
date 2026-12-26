"use client";

import { useRef, useState } from "react";
import { useLocale } from "../LocaleProvider";
import { ActionIcon } from "../Icons";
import Button from "../ui/Button";
import Dialog, { DialogTitle } from "../ui/Dialog";
import contributionsStyles from "../../src/styles/contributions.module.css";

export default function SuggestionComposer({ target, error, onClose, onSubmit }) {
  const { t } = useLocale();
  const [kind, setKind] = useState("suggestion");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef(null);

  return (
    <Dialog
      onClose={onClose}
      initialFocusRef={bodyRef}
      overlayClassName={contributionsStyles["suggestion-overlay"]}
    >
      <form
        className={contributionsStyles["suggestion-composer"]}
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          try {
            await onSubmit({ kind, body });
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className={contributionsStyles["suggestion-composer-head"]}>
          <DialogTitle asChild>
            <h2>{t("trackerExtra.composerTitle", { target })}</h2>
          </DialogTitle>
          <button type="button" onClick={onClose} aria-label={t("trackerExtra.close")}>
            <ActionIcon name="close" />
          </button>
        </div>
        <label>
          {t("trackerExtra.kind")}
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="suggestion">{t("trackerExtra.suggestChange")}</option>
            <option value="comment">{t("trackerExtra.commentNote")}</option>
          </select>
        </label>
        <label>
          {t("trackerExtra.body")}
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            minLength="2"
            maxLength="2000"
            rows="5"
            ref={bodyRef}
            required
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className={contributionsStyles["suggestion-composer-actions"]}>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("trackerExtra.cancel")}
          </Button>
          <Button variant="primary" disabled={busy}>
            {busy ? t("trackerExtra.sending") : t("trackerExtra.send")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
