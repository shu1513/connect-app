import { parseDay } from "@/lib/home/calendar";

/** The pages with a list of requests: the requests page, and the home page (plans/38). */
const LISTS: Record<string, string> = { requests: "/host/requests", home: "/" };
/** The box of the home page's calendar (plans/93-calendar-pop-up.md) names itself with this and the day in view: "calendar:2026-12-07". */
const CALENDAR_BOX = "calendar:";

/**
 * Where Accept and Decline go back to: the page the button was on, named by the form. Only our
 * own pages are allowed, from a fixed list; anything else is the page of the request itself.
 *
 * From the box of the calendar it is the home page with the same days in view, told that the answer
 * belongs to the calendar (`in=calendar`), which then says it where she is looking. `n` tells one
 * answer from the next (the moment it was given, `stamp`), so a box opened later does not repeat
 * the sentence of an earlier answer. Only a real day is carried; anything else after "calendar:"
 * is left out.
 */
export function backTo(from: unknown, bookingId: string, stamp: number = Date.now()): string {
  if (typeof from === "string" && from.startsWith(CALENDAR_BOX)) {
    const day = parseDay(from.slice(CALENDAR_BOX.length));
    return `/?in=calendar${day ? `&day=${day}` : ""}&n=${stamp.toString(36)}`;
  }
  return typeof from === "string" && Object.hasOwn(LISTS, from) ? LISTS[from] : `/bookings/${bookingId}`;
}
