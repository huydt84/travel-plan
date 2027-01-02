import { useLocale } from "../LocaleProvider";
import styles from "./assistant.module.css";

/** What the plan check found, shown with a proposal before anyone approves it. */
export default function PlanChecks({ preview }) {
  const { t } = useLocale();
  const warnings = preview?.warnings || [];
  const checks = preview?.checks;
  if (!checks || !(warnings.length || checks.hours || checks.travel)) return null;
  return <div className={styles.planChecks}>
    {warnings.length > 0 && <><h3>{t("assistantExtra.check.heading")}</h3>
      <ul>{warnings.map(({ code, mode, values }, index) => <li key={`${code}-${index}`}>
        {t(`assistantExtra.check.${code}`, { ...values, mode: mode ? t(`assistantExtra.check.mode.${mode}`) : "" })}
      </li>)}</ul></>}
    <p>{t("assistantExtra.check.summary", checks)}</p>
  </div>;
}
