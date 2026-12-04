/**
 * The two reminders to a host who has earnings ready and gives no sign of life
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 5; the numbers are the founder's): one
 * after 30 days, one after 60, and no more. After 90 days the app sends the money itself
 * (uncollected.ts). Plain rules, so every line is tested.
 *
 * The count runs from the date of her last sign of life (src/lib/profiles/last-active.ts). A
 * reminder is not a sign of life. When she gives one, the count starts again: a reminder's key
 * carries the date it was counted from, so a new date means new reminders.
 */
const DAY_MS = 24 * 3_600_000;

export const FIRST_REMINDER_AFTER_DAYS = 30;
export const SECOND_REMINDER_AFTER_DAYS = 60;
/** From here on there is no reminder: the money is sent. */
export const SEND_AFTER_DAYS = 90;

export type EarningsReminder = "first" | "second";

/**
 * Which reminder her silence calls for at this moment, or null. Each has its own window: a host whose money
 * became ready on day 70 gets the second one only, and a helper that was down sends no stale reminder later.
 */
export function reminderDue(lastActiveAt: Date, now: Date): EarningsReminder | null {
  const silentMs = now.getTime() - lastActiveAt.getTime();
  if (silentMs < FIRST_REMINDER_AFTER_DAYS * DAY_MS) return null;
  if (silentMs < SECOND_REMINDER_AFTER_DAYS * DAY_MS) return "first";
  if (silentMs < SEND_AFTER_DAYS * DAY_MS) return "second";
  return null;
}

/** When a reminder that was written and not sent is dropped: at the end of its window. */
export function earningsReminderExpiresAt(kind: EarningsReminder, lastActiveAt: Date): Date {
  return new Date(lastActiveAt.getTime() + (kind === "first" ? SECOND_REMINDER_AFTER_DAYS : SEND_AFTER_DAYS) * DAY_MS);
}

/** One reminder of each kind for each host and each date of a last sign of life. */
export const earningsReminderKey = (hostId: string, lastActiveAt: Date, kind: EarningsReminder): string => `earnings-reminder:${hostId}:${lastActiveAt.getTime()}:${kind}`;

/** The host and the date a reminder's key was written for, or null for any other key. */
export function readEarningsReminderKey(key: string): { hostId: string; lastActiveMs: number } | null {
  const found = key.match(/^earnings-reminder:([^:]+):(\d+):(?:first|second)$/);
  return found ? { hostId: found[1], lastActiveMs: Number(found[2]) } : null;
}

/**
 * Whether her silence is long enough for the app to send her earnings itself: 90 days from her last sign of
 * life (decision 1; the number is the founder's). A person without a date is never "silent".
 */
export const silentLongEnough = (lastActiveAt: Date | null, now: Date): boolean => lastActiveAt !== null && now.getTime() - lastActiveAt.getTime() >= SEND_AFTER_DAYS * DAY_MS;
