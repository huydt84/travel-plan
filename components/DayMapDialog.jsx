"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildDayMap } from "../lib/day-map.mjs";
import { useLocale } from "./LocaleProvider";
import { ActionIcon } from "./Icons";
import Dialog, { DialogTitle } from "./ui/Dialog";
import contributionsStyles from "../src/styles/contributions.module.css";
import styles from "./DayMapDialog.module.css";

export default function DayMapDialog({ heading, items, places, sources, onClose }) {
  const { t } = useLocale();
  const [container, setContainer] = useState(null);
  const [failed, setFailed] = useState(false);
  const closeRef = useRef(null);
  const showRef = useRef(null);
  const { stops, pins } = useMemo(() => buildDayMap({ items, places, sources }), [items, places, sources]);
  const missing = stops.filter((stop) => !stop.at);
  // The live clock rebuilds `items` with the same content; do not redraw the map for that.
  const pinData = JSON.stringify(pins);

  useEffect(() => {
    if (!container) return undefined;
    let map = null;
    let active = true;
    import("leaflet").then(({ default: L }) => {
      if (!active) return;
      const drawn = JSON.parse(pinData);
      map = L.map(container, { zoomAnimation: !window.matchMedia("(prefers-reduced-motion: reduce)").matches });
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      }).on("tileerror", () => setFailed(true)).on("tileload", () => setFailed(false)).addTo(map);
      map.fitBounds(L.latLngBounds(drawn.map((pin) => pin.at)), { padding: [44, 44], maxZoom: 16, animate: false });
      if (drawn.length > 1) L.polyline(drawn.flatMap((pin) => pin.stops.map((stop) => ({ number: stop.number, at: pin.at })))
        .sort((a, b) => a.number - b.number).map(({ at }) => at), { className: styles.line, interactive: false }).addTo(map);
      const markers = new Map();
      for (const pin of drawn) {
        const label = document.createElement("span");
        label.textContent = pin.stops.map((stop) => stop.number).join(", ");
        const title = pin.stops.map((stop) => `${stop.number}. ${stop.title}`).join("\n");
        const popup = document.createElement("div");
        popup.textContent = title;
        const marker = L.marker(pin.at, {
          icon: L.divIcon({ className: styles.pin, html: label, iconSize: null }), title, alt: title,
        }).bindPopup(popup, { className: styles.popup }).addTo(map);
        pin.stops.forEach((stop) => markers.set(stop.id, marker));
      }
      showRef.current = (id) => {
        const marker = markers.get(id);
        map.setView(marker.getLatLng(), Math.max(map.getZoom(), 15));
        marker.openPopup();
      };
    }, () => { if (active) setFailed(true); });
    return () => { active = false; showRef.current = null; map?.remove(); };
  }, [container, pinData]);

  return (
    <Dialog
      onClose={onClose}
      initialFocusRef={closeRef}
      overlayClassName={`${contributionsStyles["suggestion-overlay"]} ${styles.overlay}`}
    >
      <section className={styles.dialog} data-empty={!pins.length || undefined}>
        <header>
          <DialogTitle asChild><h2>{t("dayMap.title")}</h2></DialogTitle>
          <p>{heading}</p>
          <button ref={closeRef} type="button" aria-label={t("dayMap.close")} onClick={onClose}><ActionIcon name="close" /></button>
        </header>
        {pins.length > 0 && <div className={styles.canvas}>
          <div ref={setContainer} className={styles.map} role="region" aria-label={t("dayMap.title")} />
          {failed && <p role="status">{t("dayMap.offline")}</p>}
        </div>}
        <div className={styles.list}>
          {!pins.length && <p>{t("dayMap.empty")}</p>}
          {pins.length > 0 && <ol>
            {stops.filter((stop) => stop.at).map((stop) => <li key={stop.id}>
              <button type="button" onClick={() => showRef.current?.(stop.id)}>
                <span>{stop.number}</span>
                <time>{stop.start}</time>
                <strong>{stop.title}</strong>
              </button>
              <a href={stop.url} target="_blank" rel="noreferrer" aria-label={t("dayMap.openNamed", { title: stop.title })}>
                Google Maps<ActionIcon name="external" />
              </a>
            </li>)}
          </ol>}
          {missing.length > 0 && <div className={styles.missing}>
            <h3>{t("dayMap.missing")}</h3>
            <ul>{missing.map((stop) => <li key={stop.id}><time>{stop.start}</time>{stop.title}</li>)}</ul>
          </div>}
        </div>
      </section>
    </Dialog>
  );
}
