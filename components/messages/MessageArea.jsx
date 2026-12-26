"use client";

import { useEffect, useState } from "react";
import { useLocale } from "../LocaleProvider";
import { areaGate, requestAreas } from "./areas";

/** Holds its children back until the messages they need are registered. */
export default function MessageArea({ areas, children }) {
  const { locale } = useLocale();
  return <AreaGates areas={areas} locale={locale}>{children}</AreaGates>;
}

export function AreaGates({ areas, locale, children }) {
  // Fixed at mount: LocaleProvider loads the next locale before it switches, and
  // changing gates here would remount everything below them.
  const [gates] = useState(() => areas.map((area) => areaGate(locale, area)));
  useEffect(() => { requestAreas(areas); }, [areas]);
  return gates.reduceRight((content, Gate) => <Gate>{content}</Gate>, children);
}
