/**
 * A host's reminders (plans/158-check-in.md, "Remind me to check in"; plans/159-reminders-on-the-calendar.md, a
 * reminder with words of her own about none, one or several people): the words and the day rules. Plain logic with
 * no database, in a file the phone apps read too, so the website and the apps can never say or count it
 * differently. Who may set one, and saving it, is in src/lib/people/check-ins.ts.
 */
import { parseDay } from "./calendar";
import { plainDaySaid } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { dayOf } from "./rules";

/** The two choices behind the bell. */
export type CheckInWhen = "week" | "month";
export const isCheckInWhen = (value: unknown): value is CheckInWhen => value === "week" || value === "month";

/** A reminder as its host's pages are handed it: the number "Remove" and "Done" name, and its plain day ("2026-12-28"). */
export type CheckIn = { id: string; day: string };

/** Someone a reminder is about: the customer, by their own name, as beside their calls. */
export type ReminderPerson = { id: string; name: string };

/** A reminder whole (plans/159): her own words (empty: none) and the people it is about (none, one or several). */
export type Reminder = CheckIn & { text: string; people: ReminderPerson[] };

/** The bell's kind (plans/158): one person and no words. What apps of before plan 159 know a reminder as. */
export const isBellKind = (reminder: { text: string; people: unknown[] }): boolean => reminder.text === "" && reminder.people.length === 1;

/**
 * What stands before a name in a list of names: nothing before the first, " and " before the last, ", " between.
 * English only, for the two screens that still draw each name themselves with this between them; `listParts`
 * (./list-words.ts) is the same for every language, and the piece that moves those screens takes it (plans/171,
 * part 3). The names in one text, "Sam, Priya and Leo", are `listSaid` there.
 */
export const nameJoin = (index: number, count: number): string => (index === 0 ? "" : index === count - 1 ? " and " : ", ");

/** The limits of a reminder made on her calendar (plans/159): her words, the people on one, and how many she can have at a time. */
export const REMINDER = { textMost: 80, peopleMost: 10, most: 50 } as const;

/** Her words as they are stored: on one line, with no room at either end. */
export const tidyReminderText = (text: string): string => text.replace(/\s+/g, " ").trim();

/** A plain day, "2026-12-28", that is a real day and one her calendar can show: a reminder must be on a day she can go to, to see it and remove it. */
export const isPlainDay = (value: unknown): value is string => parseDay(value) !== null;

/**
 * Whether a reminder may be set for this day: today or later, by the day where she is. The day before is let
 * through too: her browser, which offers the days, may be a little behind the time zone she has saved (she is
 * travelling), and a reminder for a day that has come is simply shown at once.
 */
export function mayRemindOn(day: string, today: string): boolean {
  const [year, month, date] = today.split("-").map(Number);
  return day >= new Date(Date.UTC(year, month - 1, date - 1)).toISOString().slice(0, 10);
}

/**
 * The mark of a reminder on her calendar: the first person's first name, "Sam", and how many more, "Sam +1".
 * Nothing with nobody: the bell stands alone. Never her words: hosts show their screen.
 */
export function reminderMark(people: ReminderPerson[]): string {
  if (people.length === 0) return "";
  const first = people[0].name.trim().split(/\s+/)[0] || people[0].name;
  return people.length === 1 ? first : `${first} +${people.length - 1}`;
}

/** Today's day where she is: the day of her saved time zone, or of the world's clock when none is saved (or it is not a real one). */
export function checkInToday(timeZone: string | null | undefined, now: Date): string {
  try {
    return dayOf(now, timeZone || "UTC");
  } catch {
    return dayOf(now, "UTC");
  }
}

/** From this hour of the reminder's day, where she is, her phone is told (plans/158, rule 3). */
export const CHECK_IN_TELL_HOUR = 9;

/** The hour of the day where she is, 0 to 23, by the same time zone `checkInToday` counts the day in. */
export function checkInHour(timeZone: string | null | undefined, now: Date): number {
  const hourIn = (zone: string) => Number(new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(now));
  try {
    return hourIn(timeZone || "UTC");
  } catch {
    return hourIn("UTC");
  }
}

/** Whether a reminder for this day is to be told to her phone by now: on a later day, or on its day from 9 in the morning. */
export function checkInTellNow(day: string, timeZone: string | null | undefined, now: Date): boolean {
  const today = checkInToday(timeZone, now);
  return day < today || (day === today && checkInHour(timeZone, now) >= CHECK_IN_TELL_HOUR);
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

/**
 * A plain day in two words, "Dec 28": the same on the server, in every browser and on every phone. By the one
 * writer of plain days (plans/171, part 3, piece 3a): in the reader's language where one is handed in.
 */
export function checkInDayWords(day: string, language: Language = ENGLISH): string {
  return plainDaySaid(day, "short", language);
}

export const CHECK_IN_WORDS = {
  /** What a screen reader hears for the bell. */
  bell: (name: string) => `Remind me to check in with ${name}`,
  week: "Next week",
  month: "Next month",
  /** The line on a person's page while a reminder is set. */
  set: (day: string) => `Reminder: ${checkInDayWords(day)}`,
  remove: "Remove",
  /** The row on her home page from that day on, for a reminder with no words of hers: "Check in with Sam and Priya". */
  dueLead: "Check in with",
  due: (name: string) => `Check in with ${name}`,
  done: "Done",
  /** On her calendar (plans/159): the box's heading, and what its fields and buttons are called. */
  reminder: "Reminder",
  add: "New reminder",
  day: "Day",
  text: "What to remember",
  addPerson: "Add a person",
  name: "Name",
  takeOff: (name: string) => `Take ${name} off`,
  nobodyToAdd: "Nobody to add.",
  save: "Save",
  needsSomething: "Write something or add a person.",
  notThisDay: "Pick today or a later day.",
  tooMany: `You can have up to ${REMINDER.most} reminders.`,
  hostsOnly: "Reminders are for hosts.",
  notAllowed: "A reminder can only be about someone you have had a call with.",
  signedOut: "You are not signed in any more. Sign in again, and set it then.",
  wentWrong: "Something went wrong. Please try again.",
} as const;
