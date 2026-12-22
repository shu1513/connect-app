/**
 * "Remind me to check in" (plans/158-check-in.md): the words and the day rules of a host's reminder about a
 * customer. Plain logic with no database, in a file the phone apps read too, so the website and the apps can never
 * say or count it differently. Who may set one, and saving it, is in src/lib/people/check-ins.ts.
 */
import { dayOf } from "./rules";

/** The two choices behind the bell. */
export type CheckInWhen = "week" | "month";
export const isCheckInWhen = (value: unknown): value is CheckInWhen => value === "week" || value === "month";

/** A reminder as its host's pages are handed it: the number "Remove" and "Done" name, and its plain day ("2026-12-28"). */
export type CheckIn = { id: string; day: string };

/** Today's day where she is: the day of her saved time zone, or of the world's clock when none is saved (or it is not a real one). */
export function checkInToday(timeZone: string | null | undefined, now: Date): string {
  try {
    return dayOf(now, timeZone || "UTC");
  } catch {
    return dayOf(now, "UTC");
  }
}

/**
 * The day a reminder set today falls on. "Next week": seven days on. "Next month": the same day number in the next
 * month, or that month's last day when it is shorter (31 January gives 28 February). Days are counted on the
 * calendar, so the day the clocks change is a day like any other.
 */
export function checkInDay(when: CheckInWhen, today: string): string {
  const [year, month, date] = today.split("-").map(Number);
  if (when === "week") return new Date(Date.UTC(year, month - 1, date + 7)).toISOString().slice(0, 10);
  // `month` counts from 1, so as an index it already names the next month; day 0 of the one after is its last day.
  const lastOfNext = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date, lastOfNext))).toISOString().slice(0, 10);
}

/** A plain day in two words, "Dec 28": the same on the server, in every browser and on every phone. */
export function checkInDayWords(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export const CHECK_IN_WORDS = {
  /** What a screen reader hears for the bell. */
  bell: (name: string) => `Remind me to check in with ${name}`,
  week: "Next week",
  month: "Next month",
  /** The line in a person's box while a reminder is set. */
  set: (day: string) => `Reminder: ${checkInDayWords(day)}`,
  remove: "Remove",
  /** The row on her home page from that day on. */
  due: (name: string) => `Check in with ${name}`,
  done: "Done",
  notAllowed: "A reminder can only be about someone who has asked you for a call.",
  signedOut: "You are not signed in any more. Sign in again, and set it then.",
  wentWrong: "Something went wrong. Please try again.",
} as const;
