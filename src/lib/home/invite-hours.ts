/**
 * "Add time, then invite" (plans/163-add-time-then-invite.md): the plain part, for the website's box and the phone
 * app's screen alike. A host presses "Invite Sam to my membership" and her hours have no room for one more member:
 * she is shown how much to add to her week, on the calendar of her hours, and one button saves and invites.
 *
 * Room is counted from her usual week only (plans/19-memberships.md, row 9). The server decides who may be invited,
 * and checks the room again when it invites; this file only says what the screen shows meanwhile.
 */
// (From this folder, which the phone app's bundler reads: never from a file outside it. See mobile/metro.config.js.)
import { INVITE_PAGE_WORDS, inviteLineSaid, inviteSendSaid, inviteTitleSaid } from "./invite-words";
import { TIME_WORDS } from "./time-words";

/** A whole week, in minutes: a host's members can never need more of her than this. */
export const WHOLE_WEEK_MINUTES = 7 * 24 * 60;

/**
 * What a usual week of hours holds, in minutes: for each weekday the stretches are joined, so two that overlap are
 * not counted twice; measured by the clock. `weekday` is 1 (Monday) to 7 (Sunday).
 */
export function weekMinutes(weekly: ReadonlyArray<{ weekday: number; startMinute: number; endMinute: number }>): number {
  let week = 0;
  for (let weekday = 1; weekday <= 7; weekday++) {
    const day = weekly.filter((w) => w.weekday === weekday && w.endMinute > w.startMinute).sort((a, b) => a.startMinute - b.startMinute);
    let coveredUntil = -1;
    for (const stretch of day) {
      const from = Math.max(stretch.startMinute, coveredUntil);
      if (stretch.endMinute > from) week += stretch.endMinute - from;
      coveredUntil = Math.max(coveredUntil, stretch.endMinute);
    }
  }
  return week;
}

/**
 * What her week must hold in all, in minutes, so that a month (four weeks) holds `monthMinutes`. A week of a quarter
 * of a minute less would not be enough, so it is rounded up.
 */
export const weekNeededFor = (monthMinutes: number): number => Math.ceil(monthMinutes / 4);

/** How much is still to add to her week, in minutes, with the week as she has painted it. Never less than 0. */
export function missingInWeek(weekNeeded: number, weekly: ReadonlyArray<{ weekday: number; startMinute: number; endMinute: number }>): number {
  return Math.max(0, weekNeeded - weekMinutes(weekly));
}

/**
 * The box's sentences in English, in the form they had before the box could be said in a language, for the check
 * scripts. The box and the app's screen read the area "invite" in the reader's language (./invite-words.ts;
 * plans/171, part 3, piece 3o), and what the server refuses with is the area "invite-refusals". Never listed as an
 * area: it holds functions.
 */
export const INVITE_HOURS_WORDS = {
  title: (name: string) => inviteTitleSaid(INVITE_PAGE_WORDS, name, "en"),
  /** The one line over the calendar, while something is missing (the founder's words, 22 December 2026). */
  line: (name: string, missingMinutes: number) => inviteLineSaid(INVITE_PAGE_WORDS, TIME_WORDS, name, missingMinutes, "en"),
  send: (name: string) => inviteSendSaid(INVITE_PAGE_WORDS, name, "en"),
} as const;
