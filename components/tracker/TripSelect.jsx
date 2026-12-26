"use client";

import { useState } from "react";
import { ActionIcon } from "../Icons";
import { useLocale } from "../LocaleProvider";
import { TripPicker } from "../on-demand-dialogs";
import navigationStyles from "../../src/styles/navigation.module.css";

const OPENING_KEYS = new Set(["ArrowDown", "ArrowUp"]);

/**
 * The closed trip picker. The listbox (Radix Select and its positioning engine)
 * loads on first use; from then on TripPicker renders its own trigger.
 */
export default function TripSelect({ trips, trip, formatTitle, onSelect }) {
  const { t } = useLocale();
  const [used, setUsed] = useState(false);
  const trigger = (
    <button
      type="button"
      role="combobox"
      id="trip-picker-select"
      aria-expanded="false"
      aria-haspopup="listbox"
      aria-controls="trip-picker-options"
      aria-autocomplete="none"
      data-state="closed"
      data-trip-slug={trip.slug}
      className={navigationStyles["trip-picker-control"]}
      onPointerEnter={TripPicker.preload}
      onFocus={TripPicker.preload}
      onClick={() => setUsed(!used)}
      onKeyDown={(event) => {
        // While the listbox is still loading, Escape or a second click cancels it.
        if (event.key === "Escape") setUsed(false);
        if (!OPENING_KEYS.has(event.key)) return;
        event.preventDefault();
        setUsed(true);
      }}
    >
      <span className={navigationStyles["trip-picker-title"]}><span>{formatTitle(trip)}</span></span>
      <span aria-hidden="true" className={navigationStyles["trip-picker-affordance"]}>
        <span>{t("nav.change")}</span>
        <ActionIcon name="down" />
      </span>
    </button>
  );
  return <TripPicker when={used} fallback={trigger} trips={trips} trip={trip} formatTitle={formatTitle} onSelect={onSelect} />;
}
