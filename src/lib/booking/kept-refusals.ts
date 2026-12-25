/**
 * What the server refuses with when a host keeps a time for one person, removes one, or proposes another time
 * in place of a waiting request (plans/56-a-time-for-one-person.md, plans/69-home-page-in-order.md, decision 4),
 * in a person's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3n).
 *
 * Each is thrown as `new CalendarError(KEPT_TIME_REFUSALS.entry, { values })`, deep inside the step that holds
 * both calendars' locks, where nobody knows who reads. The page or the phone apps' door that catches it says the
 * same sentence in the reader's language (`refusalSaid`, src/words/said.ts). Three of them ("too soon", "too far
 * ahead", "taken") are also shown under the calendar before she presses, as a hint: the server fills them for
 * the reader and hands them to the calendar (`keptHintsSaid`, ./kept-said.ts).
 *
 * Sentences only. Only the server says them: the phone apps are sent the finished sentence.
 */
import { say, type Values } from "@/lib/home/say";

export const KEPT_TIME_REFUSALS = {
  // --- Why a time cannot be kept, or removed
  notYourself: "You cannot keep a time for yourself.",
  notThisPerson: "You can keep a time only for someone who has been your customer in a call, and only while the two of you can still book with each other.",
  noStart: "Enter the day and time the call starts.",
  cannotBeBooked: "You cannot be booked right now, so a time cannot be kept. Check that your page is approved and not hidden, that you have weekly hours, and that your payout account is ready if you charge for calls.",
  notALength: "Choose one of the call lengths you offer.",
  /** (plans/101-booking-on-short-notice.md, rule 6: the same 10 minutes for a paid and a free call.) */
  tooSoon: "That is too soon for the time to be booked. A time you keep must start at least {minutes, plural, one {# minute} other {# minutes}} from now.",
  tooFar: "A time can be kept up to {days, plural, one {# day} other {# days}} ahead.",
  taken: "You are already taken at that time: by a call, your break after one, a request of your own, or another time you are keeping.",
  tooMany: "You are already keeping {most, plural, one {# time} other {# times}}. Remove one first.",
  tooManyForOne: "You are already keeping {most, plural, one {# time} other {# times}} for {name}. Remove one first.",
  notThere: "That kept time can no longer be removed: it was booked or removed already, or its start has passed.",

  // --- "Propose another time" on a waiting request: why one cannot be proposed
  proposeNotWaiting: "This request is no longer waiting for an answer. Nothing was proposed, and no time is kept.",
  proposeNotNow: "A request for a call right now cannot be given another time. Accept or decline it.",
  proposeSameStart: "That is the time they asked for. Accept the request.",
  proposeNotActive: "Your host profile is not active, so you cannot propose a time.",
  proposeNoLonger: "A time can no longer be proposed for this request.",
  /**
   * The length that was asked for is one she no longer offers. One sentence for each way a length is counted
   * (minutes, hours, both), so that every language can form it, as the refusals of a request do
   * (./refusal-words.ts, `tooSoonMinutes`).
   */
  proposeLengthGoneMinutes: "You no longer offer calls of {minutes, plural, one {# minute} other {# minutes}}, so a time cannot be proposed for this request.",
  proposeLengthGoneHours: "You no longer offer calls of {hours, plural, one {# hour} other {# hours}}, so a time cannot be proposed for this request.",
  proposeLengthGoneBoth: "You no longer offer calls of {hours, plural, one {# hour} other {# hours}} {minutes, plural, one {# minute} other {# minutes}}, so a time cannot be proposed for this request.",
} as const;
export type KeptTimeRefusals = typeof KEPT_TIME_REFUSALS;

/**
 * "You no longer offer calls of 1 hour 30 minutes, …": which of the three sentences a length takes, and its
 * values, for `new CalendarError(gone.sentence, gone.values)`.
 */
export function lengthGoneOf(minutes: number, words: Pick<KeptTimeRefusals, "proposeLengthGoneMinutes" | "proposeLengthGoneHours" | "proposeLengthGoneBoth"> = KEPT_TIME_REFUSALS): { sentence: string; values: Values } {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return { sentence: words.proposeLengthGoneMinutes, values: { minutes: rest } };
  if (rest === 0) return { sentence: words.proposeLengthGoneHours, values: { hours } };
  return { sentence: words.proposeLengthGoneBoth, values: { hours, minutes: rest } };
}

/** The same as one finished sentence. */
export function lengthGoneSaid(minutes: number, language: string, words: Pick<KeptTimeRefusals, "proposeLengthGoneMinutes" | "proposeLengthGoneHours" | "proposeLengthGoneBoth"> = KEPT_TIME_REFUSALS): string {
  const gone = lengthGoneOf(minutes, words);
  return say(gone.sentence, gone.values, language);
}
