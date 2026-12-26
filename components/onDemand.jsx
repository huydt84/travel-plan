"use client";

import { useEffect, useState } from "react";
import { useLocale } from "./LocaleProvider";
import { hasLoadedMessages, loadMessages } from "./messages/areas";

/**
 * Loads a component, and the messages it needs, the first time it renders. For
 * interface that appears only after an action, such as a dialog or an editor.
 * State rather than Suspense, so React does not hold a fast load back to avoid
 * flashing a fallback, and a failed load can be retried in place.
 * A control that is always on screen passes itself as `fallback` and says `when`
 * it is needed: the fallback stays mounted, with its focus, until the load ends.
 */
export function onDemand(load, areas = []) {
  let Component = null;
  let pending = null;
  const loadComponent = () => {
    pending ??= load().then(
      (loaded) => { Component = loaded; },
      (error) => { pending = null; throw error; },
    );
    return pending;
  };

  function OnDemand({ when = true, fallback = null, ...props }) {
    const { locale, t } = useLocale();
    const [, setLoads] = useState(0);
    const [attempt, setAttempt] = useState(0);
    const [failed, setFailed] = useState(false);
    const ready = Boolean(Component) && hasLoadedMessages(locale, areas);

    useEffect(() => {
      if (ready || !when) return undefined;
      let active = true;
      Promise.all([loadComponent(), loadMessages(locale, areas)]).then(
        () => { if (active) setLoads((count) => count + 1); },
        () => { if (active) setFailed(true); },
      );
      return () => { active = false; };
    }, [ready, when, locale, attempt]);

    if (ready && when) return <Component {...props} />;
    return <>
      {fallback}
      {when && failed && <p className="form-error" role="alert">
        {t("errors.checkConnection")}{" "}
        <button type="button" onClick={() => { setFailed(false); setAttempt((count) => count + 1); }}>{t("common.retry")}</button>
      </p>}
    </>;
  }
  // Call on hover or focus to have the code ready by the time it is needed.
  OnDemand.preload = () => { loadComponent().catch(() => {}); };
  return OnDemand;
}
