"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import { useLocale } from "../LocaleProvider";
import Button from "../ui/Button";
import FormFieldLabel from "../ui/FormFieldLabel";
import styles from "../../src/styles/expenses.module.css";

export default function ExpenseDialog({ editor, payers, currency, busy, error, onClose, onSave }) {
  const { t } = useLocale();
  const [values, setValues] = useState({ payerEmail: editor.payerEmail, amount: editor.amount });
  return <Dialog.Root open onOpenChange={(next) => { if (!next) onClose(); }}>
    <Dialog.Portal><Dialog.Overlay className={styles.overlay} /><Dialog.Content className={styles.dialog} aria-describedby={undefined}>
      <Dialog.Title>{editor.expenseId ? t("expenses.edit") : t("expenses.add")}</Dialog.Title>
      <form onSubmit={(event) => { event.preventDefault(); onSave(values); }}>
        <label><FormFieldLabel required>{t("expenses.payer")}</FormFieldLabel><select autoFocus value={values.payerEmail} onChange={(event) => setValues({ ...values, payerEmail: event.target.value })} required>
          {payers.map((payer) => <option key={payer.email} value={payer.email}>{payer.displayName}</option>)}
        </select></label>
        <label><FormFieldLabel required>{t("expenses.amount")} · {currency}</FormFieldLabel><input type="number" inputMode="decimal" min={currency === "USD" ? "0.01" : "1"} step={currency === "USD" ? "0.01" : "1"} value={values.amount} onChange={(event) => setValues({ ...values, amount: event.target.value })} required /></label>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.dialogActions}><Button type="button" variant="ghost" disabled={busy} onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" disabled={busy}>{busy ? t("common.saving") : t("common.save")}</Button></div>
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
