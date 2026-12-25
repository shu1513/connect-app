/**
 * What the server refuses a host's reminder with (plans/158-check-in.md, plans/159-reminders-on-the-calendar.md),
 * as sentences a refusal can know (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3r): the area
 * "reminder-refusals". Whoever catches the refusal says it in the reader's language (`refusalSaid` on a page,
 * `refuseWith` at the phone apps' door).
 *
 * An area of its own: only areas so named are looked in for a refusal's sentence, and the phone apps do not carry
 * it. The first three are also said by the box "Reminder" itself before anything is sent (the area "reminders",
 * src/lib/home/reminder-words.ts, and "Something went wrong. …" of the area "sign-in"): a refusal may repeat a
 * label, and is only ever looked for among refusals.
 */
export const REMINDER_REFUSALS = {
  /** What was sent is not a reminder at all, or a step failed: nothing more is said about why. */
  wentWrong: "Something went wrong. Please try again.",
  needsSomething: "Write something or add a person.",
  notThisDay: "Pick today or a later day.",
  tooMany: "You can have up to {most, plural, one {# reminder} other {# reminders}}.",
  hostsOnly: "Reminders are for hosts.",
  notAllowed: "A reminder can only be about someone you have had a call with.",
  /** Someone else, or nobody, is signed in by the time the bell or the box is answered. */
  signedOut: "You are not signed in any more. Sign in again, and set it then.",
} as const;
export type ReminderRefusals = typeof REMINDER_REFUSALS;
