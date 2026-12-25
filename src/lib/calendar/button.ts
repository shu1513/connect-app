/**
 * The "Add to calendar" button on a booked call's page
 * (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a): the fallback for a person whose mail
 * service did not put the call into their calendar by itself. It has three choices. "Google Calendar" and
 * "Outlook" open that calendar's own "new event" page with the call filled in; the third hands out a small file.
 *
 * A plain file: it is handed an entry and gives back text. Which calls have the button, and the entry itself, is
 * `calendarEntryOf` (way.ts).
 *
 * THE TWO LINKS were first written from memory, not read on Google's or Microsoft's own page. Both were then
 * opened in a real browser, signed in (17 December 2026): Google's opened "new event" with the title, the time in
 * the account's own time zone and the call's address as the place; Outlook's did the same for a private
 * hotmail.com account, with the sentence and the address in the text (Outlook shows the line break between the
 * two as a space). They are the two functions below and nothing else: if a calendar wants its address another
 * way, this is the one place to change, and button.test.ts holds the exact address each one makes.
 */
import { timingSafeEqual } from "node:crypto";
import { markFor } from "@/lib/app-door/mark";
import { calendarFile } from "./ics";

/**
 * What the button adds: one person's own entry of one call. The same words as in the emails' file (ics.ts), in the
 * person's own language (./entry-words.ts; plans/171, part 5, piece 5n).
 */
export type CalendarEntry = {
  /** The call's own number for this person (`calendarUid`), the same as in the emails' file. */
  uid: string;
  /** How often the call has moved. */
  count: number;
  title: string;
  /** The one sentence of the entry, in the language the title is in. */
  sentence: string;
  startsAt: Date;
  endsAt: Date;
  /** The web address of the call's page. */
  page: string;
};

/** The sentence, and the call's web address under it: what the file's entry says too. */
const details = (entry: CalendarEntry): string => `${entry.sentence}\n${entry.page}`;

/** A moment in world time with its seconds and no thousandths: 2026-12-23T22:00:00Z. */
const moment = (at: Date): string => at.toISOString().replace(/\.\d{3}Z$/, "Z");

/**
 * Google Calendar's "new event" page with the call filled in. Both moments are in world time, written without
 * dashes and colons (20261223T220000Z), so Google shows them in the person's own time zone.
 */
export function googleCalendarLink(entry: CalendarEntry): string {
  const dates = `${moment(entry.startsAt).replace(/[-:]/g, "")}/${moment(entry.endsAt).replace(/[-:]/g, "")}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(entry.title)}&dates=${dates}&details=${encodeURIComponent(details(entry))}&location=${encodeURIComponent(entry.page)}`;
}

/**
 * Outlook's "new event" page with the call filled in, for a private account (outlook.com, hotmail.com): private
 * accounts come first for Outlook in this plan (decision 3 of the overview). An account from an employer or a
 * school has another address (outlook.office.com), and is served by the file.
 */
export function outlookCalendarLink(entry: CalendarEntry): string {
  return `https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&subject=${encodeURIComponent(entry.title)}&startdt=${moment(entry.startsAt)}&enddt=${moment(entry.endsAt)}&body=${encodeURIComponent(details(entry))}&location=${encodeURIComponent(entry.page)}`;
}

/** The file of the third choice: a plain entry, with no method, no sender, no guest and no address in it (ics.ts). */
export const entryFile = (entry: CalendarEntry, now: Date): string => calendarFile({ kind: "entry", ...entry, writtenAt: now });

/** The web address of that file, on this site. With a key only for the phone app (below). */
export const calendarFilePage = (callId: string, key?: string): string => `/calls/${callId}/calendar${key ? `?key=${key}` : ""}`;

/**
 * THE KEY FOR THE PHONE APP. The file's address asks for the website's sign-in, and the phone app has none to
 * give: its sign-in is not a browser's, and it is never handed to a browser (mobile/src/lib/website.ts). So the
 * app is given the file's address with a key in it, and opens that in the phone's browser.
 *
 * A key is good for one call, one person and a few minutes, and for this file only. It is a moment and a mark
 * only this server can make (`markFor`, as elsewhere in the app door), so nothing is saved for it. Whoever holds
 * the address can fetch that one small file until the moment has passed, and nothing else.
 *
 * The key is part of the address, so the address belongs in no log: the development log of incoming requests
 * leaves it out (next.config.ts), and a check script prints no key.
 */
export const FILE_KEY_MINUTES = 5;

const KEY = /^([0-9]{13})\.([A-Za-z0-9_-]{43})$/;
const keyMark = (callId: string, userId: string, until: string): string => markFor("calendar-file", callId, userId, until);

export function fileKeyFor(callId: string, userId: string, now: Date): string {
  const until = String(now.getTime() + FILE_KEY_MINUTES * 60_000);
  return `${until}.${keyMark(callId, userId, until)}`;
}

/** Whether a key was made by this server for this call and this person, and is not too old. */
export function fileKeyHolds(key: string, callId: string, userId: string, now: Date): boolean {
  const [, until, mark] = KEY.exec(key) ?? [];
  if (!until || !mark || Number(until) <= now.getTime()) return false;
  const expected = Buffer.from(keyMark(callId, userId, until));
  const given = Buffer.from(mark);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
