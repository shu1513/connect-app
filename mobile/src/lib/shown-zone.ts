import { createContext } from "react";

/**
 * The time zone a visitor picked on a host's page (plans/148-time-zone-on-a-host-page.md), for the request box
 * under the chosen time: a moment written in one of its sentences is in the zone the calendar above it shows.
 * Null everywhere else, which is the phone's own zone.
 */
export const ShownZone = createContext<string | null>(null);
