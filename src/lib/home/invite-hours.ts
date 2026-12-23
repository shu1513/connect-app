/**
 * "Add time, then invite" (plans/163-add-time-then-invite.md): the plain part, for the website's box and the phone
 * app's screen alike. A host presses "Invite Sam to your membership" and her hours have no room for one more member:
 * she is shown how much to add to her week, on the calendar of her hours, and one button saves and invites.
 *
 * Room is counted from her usual week only (plans/19-memberships.md, row 9). The server decides who may be invited,
 * and checks the room again when it invites; this file only says what the screen shows meanwhile.
 */
// (From this folder, which the phone app's bundler reads: never from a file outside it. See mobile/metro.config.js.)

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

/** 30 → "30 more minutes", 60 → "1 more hour", 90 → "1 more hour and 30 minutes". */
export function moreWords(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const m = `${rest} ${rest === 1 ? "minute" : "minutes"}`;
  if (hours === 0) return `${rest} more ${rest === 1 ? "minute" : "minutes"}`;
  const h = `${hours} more ${hours === 1 ? "hour" : "hours"}`;
  return rest === 0 ? h : `${h} and ${m}`;
}

export const INVITE_HOURS_WORDS = {
  title: (name: string) => `Invite ${name}`,
  /** The one line over the calendar, while something is missing (the founder's words, 22 December 2026). */
  line: (name: string, missingMinutes: number) => `To invite ${name}, add ${moreWords(missingMinutes)} to your week.`,
  send: (name: string) => `Save and invite ${name}`,
  close: "Close",
  /** What she changed would leave her members too little time: nothing was saved (the step for her members is on her hours page). */
  tooLittle: "That would leave too little time for your members. Nothing was saved.",
  notSent: "That could not be sent. Check your connection, then try again.",
  leave: "Leave without inviting?",
  leaveAsk: "The time you marked will be lost.",
} as const;
