"use client";

import { useEffect, useMemo, useState } from "react";
import { translateActivityType } from "../lib/activity-type-labels.mjs";
import { formatDuration } from "../lib/format-duration.mjs";
import { expandItinerary } from "../lib/itinerary-wire.mjs";
import { readOfflineTrip } from "../lib/offline-trip.mjs";
import { activityInstants, currentDateInTimezone, formatDateLabel, formatTripDateRange } from "../lib/trip-dates.mjs";
import { getTripTrackerState } from "../lib/trip-tracker-state.mjs";
import { ActionIcon, TypeIcon } from "./Icons";
import { useLocale } from "./LocaleProvider";
import { ActivityDetail, Citation } from "./tracker/ActivityDetail";
import MetaList from "./ui/MetaList";
import styles from "./OfflineTrip.module.css";

const DAY_LABEL = { weekday: "long", day: "2-digit", month: "2-digit" };
const mapUrl = (place) => place.googleMapsUrl
  || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([place.name, place.address].filter(Boolean).join(", "))}`;

export default function OfflineTrip() {
  const { t } = useLocale();
  const [record, setRecord] = useState(undefined);
  useEffect(() => { readOfflineTrip().catch(() => null).then(setRecord); }, []);
  if (record === undefined) return <main className={styles.page} aria-busy="true" />;
  // Plain links: they must leave this saved page and ask the server.
  if (!record) return <main className={styles.page}>
    <h1>{t("offline.title")}</h1>
    <p>{t("offline.empty")}</p>
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
    <a className={styles.live} href="/">{t("offline.openLive")}</a>
  </main>;
  return <SavedTrip record={record} />;
}

function SavedTrip({ record }) {
  const { t, intlLocale } = useLocale();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  const plan = useMemo(() => expandItinerary(record.plan), [record]);
  const { trip } = plan;
  const sources = useMemo(() => new Map(plan.sources.map((source) => [source.number, source])), [plan]);
  const places = useMemo(() => new Map(plan.places.map((place) => [String(place.id), place])), [plan]);
  const days = useMemo(() => [...Map.groupBy(plan.itinerary, (item) => item.startDate)], [plan]);
  const followed = useMemo(() => plan.itinerary.filter((item) => !item.skipped)
    .map((item) => ({ ...item, ...activityInstants(item, trip.timezone) })), [plan, trip.timezone]);
  const state = followed.length ? getTripTrackerState(now, followed) : null;
  const today = currentDateInTimezone(now, trip.timezone);
  const tripNotes = record.notes.filter((note) => !note.activityId);

  // Open at today, as the live schedule does.
  useEffect(() => { document.getElementById(`day-${currentDateInTimezone(new Date(), trip.timezone)}`)?.setAttribute("open", ""); }, [trip.timezone]);

  return <main className={styles.page}>
    <header className={styles.header}>
      <p role="status">
        <strong>{t("offline.title")}</strong>{" "}
        {t("offline.savedAt", { time: new Date(record.savedAt).toLocaleString(intlLocale, { dateStyle: "short", timeStyle: "short" }) })}
      </p>
      <a className={styles.live} href={`/?trip=${encodeURIComponent(trip.slug)}`}>{t("offline.openLive")}</a>
    </header>
    <h1>{trip.title}</h1>
    <p className={styles.range}>{formatTripDateRange(trip, {}, intlLocale)}</p>

    {state && <Now state={state} now={now} places={places} />}

    {days.map(([date, items]) => <details className={styles.day} id={`day-${date}`} key={date} open={days.length === 1 || undefined}>
      <summary aria-current={date === today ? "date" : undefined}>{formatDateLabel(date, trip.timezone, DAY_LABEL, intlLocale)}</summary>
      <ol>{items.map((item) => <Stop
        key={item.id}
        item={item}
        current={state?.mode !== "after" && state?.current?.id === item.id}
        place={places.get(String(item.placeId))}
        sources={item.refs.map((ref) => sources.get(ref)).filter(Boolean)}
        notes={record.notes.filter((note) => String(note.activityId) === String(item.id))}
      />)}</ol>
    </details>)}

    {plan.places.length > 0 && <section className={styles.section}>
      <h2>{t("offline.places")}</h2>
      <ul>{plan.places.map((place) => <li key={place.id}><Place place={place} named />{place.notes && <p>{place.notes}</p>}</li>)}</ul>
    </section>}
    {tripNotes.length > 0 && <section className={styles.section}>
      <h2>{t("offline.notes")}</h2>
      <Notes notes={tripNotes} />
    </section>}
  </main>;
}

function Now({ state, now, places }) {
  const { t, locale } = useLocale();
  if (state.mode === "after") return <section className={styles.now}><h2>{t("tracker.tripCompleted")}</h2></section>;
  const item = state.current, active = state.mode === "active";
  const countdown = formatDuration((active ? item.endAt : item.startAt) - now, t);
  const place = places.get(String(item.placeId));
  return <section className={styles.now}>
    <div>
      <p>{active ? t("tracker.status.active", { type: translateActivityType(locale, item.type) }) : t("tracker.nextActivity")}</p>
      <h2>{item.title}</h2>
      <p>{item.start} — {item.displayEnd || item.end}</p>
      {place && <Place place={place} />}
    </div>
    <p className={styles.countdown}>
      <span>{active ? t("tracker.remaining") : t("tracker.untilActivity")}</span>
      <strong>{countdown.value}</strong>
      <span>{countdown.unit}</span>
    </p>
  </section>;
}

function Stop({ item, current, place, sources, notes }) {
  const { t, locale } = useLocale();
  return <li className={styles.stop} aria-current={current ? "step" : undefined} data-skipped={item.skipped || undefined}>
    <time>{item.start}<small>{item.displayEnd || item.end}</small></time>
    <div>
      <h3><TypeIcon type={item.type} />{item.title}</h3>
      <p className={styles.meta}><MetaList>
        {item.skipped && t("delay.skippedLabel")}
        {translateActivityType(locale, item.type)}
        {item.branchLabel}
      </MetaList></p>
      {place && <Place place={place} named />}
      {(item.detail || item.reservationContacts?.length > 0) && <ActivityDetail detail={item.detail} contacts={item.reservationContacts} placement="timeline" />}
      {sources.length > 0 && <div className={styles.sources}>{sources.map((source) => <Citation key={source.number} source={source} />)}</div>}
      {notes.length > 0 && <Notes notes={notes} />}
    </div>
  </li>;
}

function Place({ place, named = false }) {
  const { t } = useLocale();
  return <p className={styles.place}>
    <span>{named && <strong>{place.name}</strong>}{place.address && place.address !== place.name && <span>{place.address}</span>}</span>
    <a href={mapUrl(place)} target="_blank" rel="noreferrer" aria-label={t("offline.openMap", { name: place.name })}>
      Google Maps<ActionIcon name="external" />
    </a>
  </p>;
}

function Notes({ notes }) {
  return <ul className={styles.notes}>{notes.map((note) => <li key={note.id}><strong>{note.author}</strong>{" "}{note.body}</li>)}</ul>;
}
