/**
 * What the server refuses with when a customer asks a host for a call right now
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2j, rule 3). Each is thrown as a `BookingError`
 * that knows its sentence (./bookings.ts: `askNow` and what only a call now uses); the box on her page, or the
 * phone apps' door, that catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "call-now-refusals": only areas so named are looked in for a refusal's sentence, and the
 * phone apps do not carry them (the server says them).
 *
 * What asking for a call refuses with whether it is asked for now or for a time (a price that changed, a card
 * that left the account, a form that is out of date) is not here: that is booking's own area (piece 2h).
 *
 * Sentences only in the list. The numbers that stand in their blanks are under it. Plain words, with nothing of
 * the server in them.
 */
import { NOW, PAY_AFTER } from "./now-rules";
import { AFTER_CALL_MINUTES } from "./rules";

export const NOW_REFUSALS = {
  /** One answer for a host who switched off, a length that no longer fits, and a block either way: they all look the same. */
  notAvailable: "This host is not available right now.",
  /** A call now with no length (plans/85): the one who asks has something of their own running, or starting too soon. */
  takenSoon: "You have a request or a call of your own now or in the next {minutes, plural, one {# minute} other {# minutes}}, so you cannot ask for a call now.",
  /** A call now with a length: the one who asks is taken then, the time kept free after each call included. */
  takenNow: "You already have a request or a call at this time, or within {minutes, plural, one {# minute} other {# minutes}} of it.",
  alreadyAsking: "You already have a request for a call now. Wait for the answer, or cancel it.",
  tooManyToday: "You have asked for a lot of calls today. Please try again tomorrow.",
  /** She said no to this person a moment ago. (Never "declined": plans/141.) */
  cannotTake: "This host cannot take your call right now. You can ask again {minutes, plural, one {# minute} other {# minutes}} after your last request ended.",
  /** She did not answer this person's last request. */
  notAnswered: "This host did not answer your last request. You can ask again {minutes, plural, one {# minute} other {# minutes}} after it ended.",
  /** A call now asked for with a saved card whose bank said no to the check (plans/151, part 5): said in the box. */
  cardNotChecked: "This card could not be checked. Choose another card.",
} as const;

export type NowRefusals = typeof NOW_REFUSALS;

/**
 * What stands in the blanks of the sentences that have one: numbers of the rules, the same for everyone. Written
 * once, for the place that refuses (./bookings.ts) and for the box that reads a refusal back from a request that
 * ended with it (./now-said.ts).
 */
export const NOW_REFUSAL_VALUES = {
  takenSoon: { minutes: PAY_AFTER.offBeforeMinutes },
  takenNow: { minutes: AFTER_CALL_MINUTES },
  cannotTake: { minutes: NOW.cooldownMinutes },
  notAnswered: { minutes: NOW.cooldownMinutes },
} as const;
