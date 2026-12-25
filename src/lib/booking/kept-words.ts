/**
 * The sentences about a time a host keeps for one person (plans/56-a-time-for-one-person.md).
 *
 * What the HOST reads is said in her language since plans/171, part 3, piece 3n: the part of her page "Available
 * hours" and of the apps' screen is the area "kept-time" (src/lib/home/kept-time-words.ts), and what keeping,
 * removing or proposing a time is refused with is the area "kept-time-refusals" (./kept-refusals.ts). What the
 * person the time is kept for reads on the host's page and the booking page was moved by part 2 (the areas
 * "host-page" and "booking").
 *
 * The messages to the person (a message under "Messages" and an email with the same words) are written in THAT
 * person's language since plans/171, part 5, piece 5c: their sentences are the areas "times-email" and
 * "times-email-terms" (./times-email-words.ts), and the step that keeps or removes a time writes them for the
 * receiver (./times-email.ts).
 *
 * What stays here: the same sentences in English under their old names, built on those areas, for the check
 * scripts that hold this English to the letter (scripts/kept-time-check.ts and its neighbours). No screen and no
 * step reads them any more: "Propose another time" and its door read the areas themselves since the pieces were
 * joined, and the messages are written from the areas in the receiver's language.
 */
import { HOURS_GRID_WORDS } from "@/lib/home/hours-grid-words";
import { cardLineSaid, KEPT_TIME_WORDS, keptLineSaid, personLineSaid, startSaid } from "@/lib/home/kept-time-words";
import { say } from "@/lib/home/say";
import { KEPT_TIME_REFUSALS, lengthGoneSaid } from "./kept-refusals";
import { ENGLISH_TIMES_MESSAGES as MESSAGES } from "./proposal-words";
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

  // --- The messages to the person (a message under "Messages" and an email with the same words): the areas
  // "times-email" and "times-email-terms", in English. `when` is in the person's own time zone.
  keptSubject: MESSAGES.keptSubject,
  keptText: (hostName: string, when: string, minutes: number) => MESSAGES.keptText(hostName, when, minutes),
  removedSubject: MESSAGES.removedSubject,
  removedText: (hostName: string, when: string, minutes: number) => MESSAGES.removedText(hostName, when, minutes),

  // --- "Propose another time" on a waiting request (plans/69-home-page-in-order.md, decision 4): a kept time that
  // expires, made from the request, which ends in the same step. The one message to the person.
  /** `oldWhen`, `when` and `until` are in the person's own time zone. */
  proposedSubject: MESSAGES.proposedSubject,
  // `cardStays`: the old request's card is one the person keeps in their account (plans/121-saved-cards.md), so nothing is said to be removed.
  proposedText: (hostName: string, oldWhen: string, when: string, minutes: number, until: string, cardStays = false) => MESSAGES.proposedText(hostName, oldWhen, when, minutes, until, cardStays),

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
