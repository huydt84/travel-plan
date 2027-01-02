"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import { useLocale } from "../LocaleProvider";
import Button from "../ui/Button";
import FormFieldLabel from "../ui/FormFieldLabel";
import styles from "../../src/styles/expenses.module.css";

export default function ExpenseDialog({ editor, payers, currency, busy, error, onClose, onSave }) {
  const { t } = useLocale();
  const [values, setValues] = useState({ payerId: editor.payerId, amount: editor.amount });
  const [sharers, setSharers] = useState(() => new Set(editor.shareIds || payers.map((payer) => payer.id)));
  const toggleSharer = (id) => setSharers((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  // Everyone is stored as "everyone", so someone who joins later is included too.
  const shareIds = sharers.size === payers.length ? null : [...sharers];
  return <Dialog.Root open onOpenChange={(next) => { if (!next) onClose(); }}>
    <Dialog.Portal><Dialog.Overlay className={styles.overlay} /><Dialog.Content className={styles.dialog} aria-describedby={undefined}>
      <Dialog.Title>{editor.expenseId ? t("expenses.edit") : t("expenses.add")}</Dialog.Title>
      <form onSubmit={(event) => { event.preventDefault(); if (sharers.size) onSave({ ...values, shareIds }); }}>
        <label><FormFieldLabel required>{t("expenses.payer")}</FormFieldLabel><select autoFocus value={values.payerId} onChange={(event) => setValues({ ...values, payerId: event.target.value })} required>
          {payers.map((payer) => <option key={payer.id} value={payer.id}>{payer.displayName}</option>)}
        </select></label>
        <label><FormFieldLabel required>{t("expenses.amount")} ({currency})</FormFieldLabel><input type="number" inputMode="decimal" min={currency === "USD" ? "0.01" : "1"} step={currency === "USD" ? "0.01" : "1"} value={values.amount} onChange={(event) => setValues({ ...values, amount: event.target.value })} required /></label>
        <fieldset className={styles.sharers}>
          <legend>{t("expenses.sharers")}</legend>
          {payers.map((payer) => <label key={payer.id}>
            <input type="checkbox" checked={sharers.has(payer.id)} onChange={() => toggleSharer(payer.id)} />
            <span>{payer.displayName}</span>
          </label>)}
        </fieldset>
        {!sharers.size && <p className={styles.error} role="alert">{t("expenses.sharersRequired")}</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.dialogActions}><Button type="button" variant="ghost" disabled={busy} onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" disabled={busy || !sharers.size}>{busy ? t("common.saving") : t("common.save")}</Button></div>
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
