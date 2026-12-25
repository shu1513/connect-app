/**
 * The call room: the functions that pick and fill the lines of a call now that is paid for after the call, and
 * the few things about the room's sentences that are not sentences. One set for the website's call screen
 * (src/app/calls/[id]/call-room.tsx) and for the phone app, which is sent them
 * (plans/45-phone-apps/09-the-call.md). Plain words, nothing of the server in them.
 *
 * The sentences themselves are written in a words object, `ROOM_WORDS` (src/lib/home/room-words.ts, the area
 * "room"; plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2l). A function here is handed them in
 * the reader's language (`RoomSaid`; `roomSaid` in ./room-said.ts reads them for a language). `ENGLISH_ROOM` is
 * the same in English, for logs and checks.
 */
import { PAY_AFTER } from "@/lib/booking/now-rules";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { ROOM_WORDS, type RoomWords } from "@/lib/home/room-words";
import { say } from "@/lib/home/say";

export { ROOM_WORDS };

/** The room's sentences in one reader's language, and that language. */
export type RoomSaid = { room: RoomWords; language: Language };

/** The same in English. */
export const ENGLISH_ROOM: RoomSaid = { room: ROOM_WORDS, language: ENGLISH };

/**
 * For a copy of the phone apps built before piece 2l: it puts these words in front of the clock itself ("Starts in"
 * + " 4:10"). Cut from a translated sentence the halves would read broken in a language that puts the clock
 * elsewhere, so they stay these English halves in every language. A newer copy says the whole sentence from its
 * own list (`clockLineSaid`, src/lib/home/room-words.ts). Not sentences of an area: nobody translates a half.
 */
export const OLD_APP_CLOCK = { startsIn: "Starts in", timeLeft: "Time left", endsIn: "This call ends in", running: "This call has run for" } as const;

/** Why a call that is paid for afterwards ends where it ends (`PayAfterWhy` in src/lib/booking/pay-after.ts; written out here because this file has nothing of the server in it). */
export type EndsWhy = "bank_no" | "host_next" | "customer_next" | "longest" | "alone" | "no_more" | "waiting";

/** The last minutes of such a call that the big countdown runs for (decisions 7 and 14: 2 minutes, where a booked call has one). */
export const PAY_AFTER_COUNTDOWN_SECONDS = 120;

/** The longest such a call can run, in hours: the number in "6 hours is the longest a call can run." */
const LONGEST_HOURS = PAY_AFTER.longestMinutes / 60;

/**
 * The call screen of a call now that is paid for after the call (plans/85-call-now-pay-after.md): it has no time
 * left to show, because none is fixed. It says how long the call has run and, whenever an end is known, when the
 * call ends and why. The countdown of the last 2 minutes never runs without its reason (decision 7).
 *
 * `other`: the other person, as the one reading knows them. `at`, `nextAt`: times of day as the screen writes them
 * ("1:58 PM"), in the reader's own time zone.
 */

/** Under the clock while nothing ends the call. `per15`, `perMinute`: written out, "$20.00" and "$1.33". */
export function goesOnSaid(said: RoomSaid, role: "host" | "customer", per15: string, perMinute: string): string {
  return role === "customer" ? say(said.room.goesOnCustomer, { per15, perMinute }, said.language) : say(said.room.goesOnHost, { per15 }, said.language);
}

/** Whether the booked call a call runs into is the reader's own: the host's next call for the host, the customer's for the customer. */
const isOwnNext = (why: EndsWhy, role: "host" | "customer") => (why === "host_next" && role === "host") || (why === "customer_next" && role === "customer");

/** Under the clock as soon as an end is known, and until the countdown takes over (decision 14). Null for a reason that only the last minutes have. */
export function endsAtSaid(said: RoomSaid, input: { why: EndsWhy; role: "host" | "customer"; other: string; at: string; nextAt: string | null }): string | null {
  const { room, language } = said;
  const { at } = input;
  switch (input.why) {
    case "bank_no":
      return input.role === "customer" ? say(room.endsBankNoCustomer, { at }, language) : say(room.endsBankNoHost, { at }, language);
    case "host_next":
    case "customer_next":
      if (isOwnNext(input.why, input.role)) return input.nextAt ? say(room.endsYouNextAt, { at, next: input.nextAt }, language) : say(room.endsYouNext, { at }, language);
      return input.nextAt ? say(room.endsOtherNextAt, { at, name: input.other, next: input.nextAt }, language) : say(room.endsOtherNext, { at, name: input.other }, language);
    case "longest":
      return say(room.endsLongest, { at, hours: LONGEST_HOURS }, language);
    default:
      return null;
  }
}

/** Beside the countdown, for all of its 2 minutes: "This call ends in 1:47" stands above it. */
export function countdownReasonSaid(said: RoomSaid, input: { why: EndsWhy; role: "host" | "customer"; other: string; nextAt: string | null }): string {
  const { room, language } = said;
  switch (input.why) {
    case "bank_no":
      return input.role === "customer" ? room.whyBankNoCustomer : room.whyBankNoHost;
    case "host_next":
    case "customer_next":
      if (isOwnNext(input.why, input.role)) return input.nextAt ? say(room.whyYouNextAt, { next: input.nextAt }, language) : room.whyYouNext;
      return input.nextAt ? say(room.whyOtherNextAt, { name: input.other, next: input.nextAt }, language) : say(room.whyOtherNext, { name: input.other }, language);
    case "longest":
      return say(room.whyLongest, { hours: LONGEST_HOURS }, language);
    case "alone":
      return room.whyAlone;
    case "waiting":
      return input.role === "customer" ? room.whyWaitingCustomer : room.whyWaitingHost;
    default:
      return room.whyNoMore;
  }
}
