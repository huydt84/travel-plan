"use client";

import * as Select from "@radix-ui/react-select";
import { ActionIcon } from "../Icons";
import { useLocale } from "../LocaleProvider";
import navigationStyles from "../../src/styles/navigation.module.css";

// Mounted by TripSelect in response to a click or key press, hence defaultOpen.
export default function TripPicker({ trips, trip: current, formatTitle, onSelect }) {
  const { t } = useLocale();
  return (
    <Select.Root value={current.slug} onValueChange={onSelect} defaultOpen>
      <Select.Trigger
        id="trip-picker-select"
        data-trip-slug={current.slug}
        className={navigationStyles["trip-picker-control"]}
        onKeyDown={(event) => {
          // Radix typeahead on a closed trigger commits a value immediately.
          // Trip changes require an explicit selection from the open list.
          if (event.key.length === 1 && event.key !== " ") event.preventDefault();
        }}
      >
        <span className={navigationStyles["trip-picker-title"]}>
          <Select.Value>{formatTitle(current)}</Select.Value>
        </span>
        <Select.Icon className={navigationStyles["trip-picker-affordance"]}>
          <span>{t("nav.change")}</span>
          <ActionIcon name="down" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className={navigationStyles["trip-picker-popup"]}
          position="popper"
          side="bottom"
          align="end"
          sideOffset={7}
          collisionPadding={12}
        >
          <Select.Viewport className={navigationStyles["trip-picker-options"]}>
            {trips.map((trip) => (
              <Select.Item
                className={navigationStyles["trip-picker-option"]}
                value={trip.slug}
                key={trip.slug}
              >
                <Select.ItemText>{formatTitle(trip)}</Select.ItemText>
                <Select.ItemIndicator className={navigationStyles["trip-picker-check"]}>
                  <ActionIcon name="check" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
