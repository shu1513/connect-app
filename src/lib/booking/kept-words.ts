/**
 * The sentences about a time a host keeps for one person (plans/56-a-time-for-one-person.md).
 *
 * What the HOST reads is said in her language since plans/171, part 3, piece 3n: the part of her page "Available
 * hours" and of the apps' screen is the area "kept-time" (src/lib/home/kept-time-words.ts), and what keeping,
 * removing or proposing a time is refused with is the area "kept-time-refusals" (./kept-refusals.ts). What the
 * person the time is kept for reads on the host's page and the booking page was moved by part 2 (the areas
 * "host-page" and "booking").
 *
 * What stays here:
 *
 * - The messages to the person (a message under "Messages" and an email with the same words), in English until
 *   part 5: they are written once, into another person's messages, by a step that does not know who reads.
 * - The same sentences in English under their old names, built on the two areas. Other screens that are not
 *   moved yet still read them from here ("Propose another time": src/lib/booking/proposals.ts,
 *   src/lib/app-door/requests.ts, src/app/api/app/bookings/[id]/[step]/route.ts), and so do the check scripts
 *   that hold this English to the letter (scripts/kept-time-check.ts and its neighbours). A refusal thrown from
 *   one of these entries is the very sentence of the area, so it is said in the reader's language all the same.
 */
import { HOURS_GRID_WORDS } from "@/lib/home/hours-grid-words";
import { cardLineSaid, KEPT_TIME_WORDS, keptLineSaid, personLineSaid, startSaid } from "@/lib/home/kept-time-words";
import { say } from "@/lib/home/say";
import { KEPT_TIME_REFUSALS, lengthGoneSaid } from "./kept-refusals";
import { KEPT, lengthWords, PROPOSAL_HOURS } from "./rules";

const EN = "en";

export const KEPT_WORDS = {
  // --- The host's calendar page: the area "kept-time", in English.
  title: KEPT_TIME_WORDS.title,
  words: KEPT_TIME_WORDS.words,
  noPeople: KEPT_TIME_WORDS.noPeople,
  person: KEPT_TIME_WORDS.person,
  /** One person to choose; `lastCall` is the day of their last call, in her calendar's time zone. It tells two people with one name apart. */
  personLine: (name: string, lastCall: string) => personLineSaid(KEPT_TIME_WORDS, name, lastCall, EN),
  choose: KEPT_TIME_WORDS.choose,
  /** The card of the person chosen: how often the two have talked, and when last (in her calendar's time zone). */
  cardLine: (calls: number, lastCall: string) => cardLineSaid(KEPT_TIME_WORDS, calls, lastCall, EN),
  noCard: KEPT_TIME_WORDS.noCard,
  notSent: KEPT_TIME_WORDS.notSent,
  gridHow: KEPT_TIME_WORDS.gridHow,
  gridHowPhone: KEPT_TIME_WORDS.gridHowPhone,
  // ("Busy" is the word of the calendar of her hours: the area "hours-grid".)
  keyTaken: HOURS_GRID_WORDS.busy,
  keyShut: KEPT_TIME_WORDS.keyShut,
  keyBlock: KEPT_TIME_WORDS.keyBlock,
  keyAsked: KEPT_TIME_WORDS.keyAsked,
  start: (timeZone: string) => startSaid(KEPT_TIME_WORDS, timeZone.replace(/_/g, " "), EN),
  // ("Length" and "Remove" are said from the areas that first wrote them: "host-page" and "cards".)
  keep: KEPT_TIME_WORDS.keep,
  listTitle: KEPT_TIME_WORDS.listTitle,
  /** One line of that list; `when` is in her calendar's time zone. */
  line: (when: string, minutes: number, name: string) => keptLineSaid(KEPT_TIME_WORDS, when, lengthWords(minutes), name, EN),
  kept: KEPT_TIME_WORDS.kept,
  removed: KEPT_TIME_WORDS.removed,

  // --- Why a time cannot be kept, or removed: the area "kept-time-refusals", in English.
  notYourself: KEPT_TIME_REFUSALS.notYourself,
  notThisPerson: KEPT_TIME_REFUSALS.notThisPerson,
  noStart: KEPT_TIME_REFUSALS.noStart,
  cannotBeBooked: KEPT_TIME_REFUSALS.cannotBeBooked,
  notALength: KEPT_TIME_REFUSALS.notALength,
  /** (plans/101-booking-on-short-notice.md, rule 6: the same 10 minutes for a paid and a free call.) */
  tooSoon: (minutes: number) => say(KEPT_TIME_REFUSALS.tooSoon, { minutes }, EN),
  tooFar: say(KEPT_TIME_REFUSALS.tooFar, { days: KEPT.daysAhead }, EN),
  taken: KEPT_TIME_REFUSALS.taken,
  tooMany: say(KEPT_TIME_REFUSALS.tooMany, { most: KEPT.perHost }, EN),
  tooManyForOne: (name: string) => say(KEPT_TIME_REFUSALS.tooManyForOne, { most: KEPT.perPerson, name }, EN),
  notThere: KEPT_TIME_REFUSALS.notThere,

  // --- The messages to the person (a message under "Messages" and an email with the same words). `when` is in the person's own time zone.
  // plans/171, part 5.
  keptSubject: (hostName: string) => `${hostName} has kept a time for you`,
  // plans/171, part 5.
  keptText: (hostName: string, when: string, minutes: number) =>
    `${hostName} has kept a time for a call with you: ${when}, for ${lengthWords(minutes)}.\n\nNobody else can ask ${hostName} for this time. When you book it, the call is fixed at once, without waiting for an answer, at ${hostName}'s usual price. Open the link to see the details and book it.`,
  // plans/171, part 5.
  removedSubject: (hostName: string) => `${hostName} is no longer keeping a time for you`,
  // plans/171, part 5.
  removedText: (hostName: string, when: string, minutes: number) => `${hostName} is no longer keeping ${when} (${lengthWords(minutes)}) for you. Nothing was booked.`,

  // --- "Propose another time" on a waiting request (plans/69-home-page-in-order.md, decision 4): a kept time that
  // expires, made from the request, which ends in the same step. The one message to the person.
  /** `oldWhen`, `when` and `until` are in the person's own time zone. */
  // plans/171, part 5.
  proposedSubject: (hostName: string) => `${hostName} has proposed another time`,
  // `cardStays`: the old request's card is one the person keeps in their account (plans/121-saved-cards.md), so nothing is said to be removed.
  // plans/171, part 5.
  proposedText: (hostName: string, oldWhen: string, when: string, minutes: number, until: string, cardStays = false) =>
    `${hostName} cannot do ${oldWhen}, and has kept another time for you instead: ${when}, for ${lengthWords(minutes)}. It is kept for you until ${until}.\n\nYour request for ${oldWhen} has ended. Nothing was held or charged for it${cardStays ? "" : ", and any card details saved for it are removed"}. When you book the new time, the call is fixed at once, without waiting for an answer, at ${hostName}'s usual price. Open the link to see the details and book it. If the new time does not suit you, you can ask ${hostName} for a different one.`,

  // --- "Propose another time": why one cannot be proposed (the area "kept-time-refusals"), and what she is told before she proposes (the area "kept-time").
  proposeNotWaiting: KEPT_TIME_REFUSALS.proposeNotWaiting,
  proposeNotNow: KEPT_TIME_REFUSALS.proposeNotNow,
  proposeSameStart: KEPT_TIME_REFUSALS.proposeSameStart,
  proposeNotActive: KEPT_TIME_REFUSALS.proposeNotActive,
  proposeNoLonger: KEPT_TIME_REFUSALS.proposeNoLonger,
  proposeLengthGone: (minutes: number) => lengthGoneSaid(minutes, EN),
  /** Said to the host in the small form, before she proposes. */
  proposeHint: say(KEPT_TIME_WORDS.proposeHint, { hours: PROPOSAL_HOURS }, EN),

  // (The box on the host's page, for the person a time is kept for, is said in the reader's language since plans/171,
  // piece 2e: its four sentences are `HOST_WORDS.keptTitle`, `keptWords`, `keptBook` and `keptUntil`, src/lib/home/host-words.ts.)
} as const;
