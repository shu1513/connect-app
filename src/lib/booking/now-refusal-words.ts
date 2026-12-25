/**
 * What the server refuses with when a customer asks a host for a call right now
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2j, rule 3). Each is thrown as a `BookingError`
 * that knows its sentence (./bookings.ts: `askNow` and what only a call now uses); the box on her page, or the
 * phone apps' door, that catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * The sentences themselves stand once, in booking's own area of refusals ("booking-refusals", piece 2h,
 * ./refusal-words.ts): the two pieces were built side by side, and a refusal is never said two ways. This file
 * names the eight that only a call now meets, for the box that reads a refusal back from a request that ended
 * with it (./now-said.ts), with the numbers that stand in their blanks.
 */
import { NOW, PAY_AFTER } from "./now-rules";
import { BOOKING_REFUSALS as NO } from "./refusal-words";
import { AFTER_CALL_MINUTES } from "./rules";

export const NOW_REFUSALS = {
  /** One answer for a host who switched off, a length that no longer fits, and a block either way: they all look the same. */
  notAvailable: NO.hostNotAvailable,
  /** A call now with no length (plans/85): the one who asks has something of their own running, or starting too soon. */
  takenSoon: NO.takenSoon,
  /** A call now with a length: the one who asks is taken then, the time kept free after each call included. */
  takenNow: NO.takenNow,
  alreadyAsking: NO.nowAlready,
  tooManyToday: NO.nowALot,
  /** She said no to this person a moment ago. (Never "declined": plans/141.) */
  cannotTake: NO.nowAfterNo,
  /** She did not answer this person's last request. */
  notAnswered: NO.nowNotAnswered,
  /** A call now asked for with a saved card whose bank said no to the check (plans/151, part 5): said in the box. */
  cardNotChecked: NO.cardNotChecked,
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
