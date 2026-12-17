/** When each reminder may be sent. Plain logic, tested on its own. */
const HOUR = 3_600_000;
const MINUTE = 60_000;

export type Kind = "day" | "hour" | "open";
/** Each reminder's window: from how long before the start it may be sent, until when. */
const WINDOWS: Record<Kind, { from: number; until: number }> = {
  day: { from: 24 * HOUR, until: 23 * HOUR },
  hour: { from: 60 * MINUTE, until: 30 * MINUTE },
  open: { from: 5 * MINUTE, until: 0 },
};

/**
 * Until when a reminder that could not be sent yet is still worth sending. After this it is dropped.
 * A late "Tomorrow" or hour-before email would be wrong, and so would "the room is open now" hours
 * into a long call: that one is dropped 5 minutes after the start (no call is shorter than that).
 */
export function reminderExpiresAt(kind: Kind, startsAt: Date): Date {
  const start = startsAt.getTime();
  return new Date(kind === "day" ? start - 12 * HOUR : kind === "hour" ? start - 5 * MINUTE : start + 5 * MINUTE);
}

/** Which reminders are due for a call that starts at `startsAt`, right now. Plain logic, tested on its own. */
export function dueReminders(startsAt: Date, now: Date): Kind[] {
  const left = startsAt.getTime() - now.getTime();
  return (Object.keys(WINDOWS) as Kind[]).filter((kind) => left <= WINDOWS[kind].from && left > WINDOWS[kind].until);
}

/**
 * The reminders that are no longer sent by email (plans/140-fewer-emails-about-calls.md, the founder, 16 December
 * 2026): "Tomorrow", "Your room is open", and the host's "A request for a call runs out soon". Only the hour-before one ("You have a call with … today at …")
 * still goes. Plain logic, tested on its own.
 */
export function reminderCutFromEmail(key: string): boolean {
  if (/^expiring:/.test(key)) return true;
  const reminder = key.match(/^reminder:[^:]+:[^:]+:(day|hour|open)(?::m\d+)?$/);
  return reminder !== null && reminder[1] !== "hour";
}

/**
 * The subject of the hour-before reminder, with the call's time in it (the founder, 16 December 2026): "You have a
 * call with Maya Lopez today at 2:00 PM EST". The reminder is written any time between 60 and 30 minutes before the
 * start, so "in an hour" could be wrong; the time never is. "today" is said only when the call is on the same day,
 * in the person's own time zone, as the moment the reminder is written: a call just after midnight is "at 12:15 AM"
 * with no day word, which stays true whichever side of midnight the email is read on. Plain logic, tested on its own.
 */
export function hourReminderSubject(otherName: string, startsAt: Date, now: Date, timeZone: string): string {
  const day = (moment: Date) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(moment);
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(startsAt);
  return `You have a call with ${otherName} ${day(startsAt) === day(now) ? "today " : ""}at ${time}`;
}

