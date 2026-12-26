"use client";

import { useLocale } from "../LocaleProvider";
import Dialog, { DialogTitle } from "../ui/Dialog";
import contributionsStyles from "../../src/styles/contributions.module.css";
import { SourceForm } from "./EditorForms";

export default function SourceEditorDialog({ editor, onSave, onClose }) {
  const { t } = useLocale();
  const { kind, source } = editor;
  return (
    <Dialog
      onClose={onClose}
      overlayClassName={`${contributionsStyles["suggestion-overlay"]} ${contributionsStyles["source-editor-overlay"]}`}
    >
      <section className={contributionsStyles["source-editor-dialog"]}>
        <DialogTitle asChild>
          <span className="sr-only">
            {source
              ? t(kind === "route" ? "adminRoutes.edit" : "adminExtra.message227", { number: source.number, value0: source.number })
              : t(kind === "route" ? "adminRoutes.new" : "adminExtra.message228")}
          </span>
        </DialogTitle>
        <SourceForm
          key={source?.number ?? `new-${kind}`}
          kind={kind}
          source={source}
          onSave={onSave}
          onCancel={onClose}
        />
      </section>
    </Dialog>
  );
}
