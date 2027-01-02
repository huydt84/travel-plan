"use client";

import { useEffect, useRef, useState } from "react";
import { parseContactDirectory } from "../../lib/contact-directory.mjs";
import trackerStyles from "../../src/styles/tracker.module.css";
import { ActionIcon } from "../Icons";
import { useLocale } from "../LocaleProvider";

export function ActivityDetail({ detail, contacts: structuredContacts, placement }) {
  const hasStructuredContacts = structuredContacts?.length > 0;
  const contacts = hasStructuredContacts ? structuredContacts : parseContactDirectory(detail);
  const className =
    placement === "station"
      ? trackerStyles["now-detail"]
      : placement === "mobile"
        ? trackerStyles["mobile-foldout-detail"]
        : undefined;
  if (!contacts) {
    return detail ? <p className={className}>{detail}</p> : null;
  }
  return <>
    {hasStructuredContacts && detail ? <p className={className}>{detail}</p> : null}
    <ContactDirectory contacts={contacts} placement={placement} structured={hasStructuredContacts} />
  </>;
}

function ContactDirectory({ contacts, placement, structured = false }) {
  const { t } = useLocale();
  const [copyState, setCopyState] = useState({ phone: null, status: "idle" });
  const resetTimerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(resetTimerRef.current), []);

  const copyPhone = async (contact) => {
    window.clearTimeout(resetTimerRef.current);
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(contact.phone);
      setCopyState({ phone: contact.phone, status: "copied" });
    } catch {
      setCopyState({ phone: contact.phone, status: "error" });
    }
    resetTimerRef.current = window.setTimeout(
      () => setCopyState({ phone: null, status: "idle" }),
      2_000,
    );
  };

  return (
    <div
      className={`${trackerStyles["contact-directory"]} ${trackerStyles[`contact-directory-${placement}`]}`}
      aria-label={t(structured ? "trackerExtra.reservationContacts" : "trackerExtra.phones")}
    >
      {contacts.map((contact) => {
        const state =
          copyState.phone === contact.phone ? copyState.status : "idle";
        const buttonLabel =
          state === "copied"
            ? t("trackerExtra.copied")
            : state === "error"
              ? t("trackerExtra.copyError")
              : t("trackerExtra.copy");
        return (
          <div
            className={trackerStyles["contact-directory-row"]}
            key={`${contact.name}-${contact.phone || ""}-${contact.link || ""}`}
          >
            <span className={trackerStyles["contact-directory-name"]}>
              {contact.name}
            </span>
            {contact.phone ? <a
              className={trackerStyles["contact-directory-phone"]}
              href={`tel:${contact.dial || contact.phone.replace(/(?!^)\+/g, "").replace(/[^\d+]/g, "")}`}
              aria-label={t("trackerExtra.call", { name: contact.name, phone: contact.phone })}
            >{contact.phone}</a> : <span className={trackerStyles["contact-directory-empty"]} />}
            {contact.link ? <a
              className={trackerStyles["contact-directory-link"]}
              href={contact.link}
              target="_blank"
              rel="noreferrer"
              aria-label={t("trackerExtra.openReservationLink", { name: contact.name })}
            >
              {t("trackerExtra.reservationLink")}
              <ActionIcon name="external" />
            </a> : <span className={trackerStyles["contact-directory-empty"]} />}
            {contact.phone ? <button
              className={
                state === "copied"
                  ? "is-copied"
                  : state === "error"
                    ? "is-error"
                    : ""
              }
              type="button"
              aria-label={t("trackerExtra.copyPhoneName", { action: buttonLabel, name: contact.name })}
              title={t("trackerExtra.copyPhone", { action: buttonLabel })}
              onClick={() => copyPhone(contact)}
            >
              <ActionIcon name={state === "copied" ? "check" : "copy"} />
            </button> : <span className={trackerStyles["contact-directory-empty-action"]} />}
          </div>
        );
      })}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {copyState.status === "copied"
          ? t("trackerExtra.copiedPhone", { phone: copyState.phone })
          : copyState.status === "error"
            ? t("trackerExtra.failedPhone", { phone: copyState.phone })
            : ""}
      </span>
    </div>
  );
}

export function Citation({ source }) {
  const { t } = useLocale();
  if (!source) return null;
  return (
    <a
      className={trackerStyles["citation"]}
      href={source.url}
      target="_blank"
      rel="noreferrer"
      aria-label={t(source.kind === "route" ? "trackerExtra.openRoute" : "trackerExtra.openSource", { number: source.number })}
    >
      {t(source.kind === "route" ? "trackerExtra.route" : "trackerExtra.source", { number: source.number })}
      <ActionIcon name="external" />
    </a>
  );
}
