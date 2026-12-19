"use client";

import { createContext, useSyncExternalStore } from "react";

/**
 * The time zone a visitor looks at a host's open times in (plans/148-time-zone-on-a-host-page.md). It is the
 * browser's own, until the visitor picks another from the line above the calendar: someone who will be elsewhere on
 * the day of the call sees the times as they will be there.
 *
 * The choice is kept in the page's memory only. It is shared by the calendars on the page (a member sees two), it
 * lasts while the person moves around the site without loading it anew, and it is never saved or sent anywhere.
 * Every other time on the site stays in the browser's own zone.
 */
let chosen: string | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The browser's own time zone. */
export const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The zone a calendar shows: the one picked, otherwise the browser's own. Null until the page runs in the browser.
 * Only a calendar that has the list itself follows the choice (`follows`): one without it (the page of times a
 * host proposes) stays in the browser's own zone, since nobody could change it back there.
 */
export function useViewZone(follows: boolean): string | null {
  return useSyncExternalStore(subscribe, () => (follows ? chosen : null) ?? browserZone(), () => null);
}

/** A zone picked from the list. The browser's own zone is no choice: the page is back to following the browser. */
export function chooseZone(zone: string): void {
  chosen = zone === browserZone() ? null : zone;
  listeners.forEach((listener) => listener());
}

/**
 * For the request box under a chosen time: a time written inside it (`LocalTime`) is in the zone the calendar above
 * it shows. Null everywhere else, which is the browser's own zone.
 */
export const ViewZone = createContext<string | null>(null);
