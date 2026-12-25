/**
 * The page of one request for a call: the functions that pick and fill its sentences, kept in one place so that
 * the website's page and the phone app say the same (plans/45-phone-apps/06-asking-for-a-call.md).
 *
 * The sentences themselves are written in two words objects (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2i): `REQUEST_PAGE_WORDS` (src/lib/home/request-words.ts, the area "request") and `REQUEST_REFUSALS`
 * (./request-refusals.ts, the area "request-refusals": why a request ended unsent, and what a step is refused
 * with). A function here is handed them in the reader's language (`RequestSaid`; `requestSaid` in
 * ./request-said.ts reads them for a language), and says English when it is handed none.
 *
 * What stays English here whoever reads: a member's booking and member time (part 4 of the plan), and the price
 * line of a call now that is paid for afterwards (piece 2j).
 */
import { BOOKING_WORDS, type BookingWords } from "@/lib/home/booking-words";
import { REQUEST_PAGE_WORDS, type RequestPageWords } from "@/lib/home/request-words";
import { say } from "@/lib/home/say";
import { partPrice, partsOfBooking } from "@/lib/membership/part-words";
import { formatMoney } from "@/lib/payments/access";
import { perMinuteCents } from "./now-rules";
import { ENGLISH_NOW, payAfterPrice, type NowSaid } from "./now-words";
import { REQUEST_REFUSALS, type RequestRefusals } from "./request-refusals";
import { HOST_AWAY, NOT_ANSWERED, PASSED_OVER, TIME_TAKEN } from "./rules";

/**
 * The words these functions say, in one reader's language: the request's own, what the server refuses with and
 * why a request ended, and what the request box before it says too: the two words of the price line ("Price",
 * and what stands for a price of zero), and the two sentences the home page says once a request is sent.
 */
export type RequestSaid = { request: RequestPageWords; refusals: RequestRefusals; book: Pick<BookingWords, "priceLabel" | "priceNone" | "sent" | "sentLater">; /** The words of "Call now", for the price of a call paid for afterwards; English where none are handed. */ now?: NowSaid; language: string };

/** The same in English: for the host's screens (part 3 of the plan), for logs and for the check scripts. */
export const ENGLISH_REQUEST: RequestSaid = { request: REQUEST_PAGE_WORDS, refusals: REQUEST_REFUSALS, book: BOOKING_WORDS, language: "en" };

// plans/171, part 4: a member's booking, moved later. It was made with membership time: no request, no answer, no card step.
const MEMBER_STAGE_FOR_CUSTOMER: Record<string, string> = {
  paying: "We are taking this month's payment. Your call is booked as soon as that is done.",
  accepted: "Booked with your membership.",
  ran_out: "This call was not booked.",
  cancelled: "This call was cancelled.",
};
const MEMBER_STAGE_FOR_HOST: Record<string, string> = {
  accepted: "Booked by a member of yours. There is nothing for you to accept.",
  cancelled: "This call was cancelled.",
};
// plans/171, part 4: member time, moved later. The member time of a request with member time and the rest by card was gone at her yes (plans/169, rule 7).
const MEMBER_TIME_GONE_FOR_HOST = "This request could no longer be accepted.";
const MEMBER_TIME_GONE_FOR_CUSTOMER = "Your member time for this request was no longer there.";

/** `keptOver`: said by the request's page for a request at its card step whose kept time is over (request-page.ts). */
type Told = {
  stage: string;
  source: string;
  endedReason: string | null;
  totalCents: number;
  lengthMinutes: number;
  partMonthId?: string | null;
  memberMinutes?: number | null;
  keptTimeId?: string | null;
  keptOver?: boolean;
  /** The kept time is one of the times she proposed, set aside when he chose it (request-page.ts). */
  keptProposed?: boolean;
  /** A call now that is paid for after the call (plans/85-call-now-pay-after.md): its length and total only stand for its first part, and are shown to nobody. */
  payAfter?: boolean;
  pricePer15Cents?: number;
};

/** The heading of the page. */
export function requestTitle(booking: Told, role: "host" | "customer", otherName: string | undefined, said: RequestSaid = ENGLISH_REQUEST): string {
  // plans/171, part 4: a member's booking, moved later.
  if (booking.source === "member") return role === "host" ? `Call with ${otherName}` : `Your call with ${otherName}`;
  // "Call request to Maya" (the founder, 14 December 2026; it stood as "Your request to Maya").
  return role === "host" ? say(said.request.host.title, { name: String(otherName) }, said.language) : say(said.request.title, { host: String(otherName) }, said.language);
}

/**
 * The reason written on a request that was ended from outside (a block between the two, a closed
 * account): it "could not go ahead". The host's usual sentence for a request that ran out, "it
 * was not answered in time", would then say something that did not happen.
 */
export const COULD_NOT_GO_AHEAD = "the request could not go ahead";

/** The sentence of a stage, by the stage's name as the database writes it; undefined for a stage that has none. */
function ofStage(sentences: Readonly<Record<string, string>>, stage: string): string | undefined {
  return Object.hasOwn(sentences, stage) ? sentences[stage] : undefined;
}

/** Where the request stands, in one sentence, for the one of its two people who is looking. Empty at the card step, which has no sentence. */
export function stageWords(booking: Told, role: "host" | "customer", said: RequestSaid = ENGLISH_REQUEST): string {
  const mine = said.request;
  const hers = said.request.host;
  // Her time was taken when she declined, or when the time to answer ran out (plans/135): the customer is told that, and no more.
  if (role === "customer" && booking.endedReason === TIME_TAKEN) return mine.stage.passed_over;
  if (role === "customer" && booking.stage === "passed_over" && booking.source === "now") return mine.nowPassedOver;
  // A request that ended because a call the host booked for herself took its time (plans/42). The customer is not told why she is not free.
  if (booking.stage === "passed_over" && booking.endedReason === PASSED_OVER.ownCall) return role === "host" ? hers.ownCall : mine.stage.passed_over;
  if (booking.stage === "passed_over" && booking.endedReason === PASSED_OVER.memberTime) return role === "host" ? MEMBER_TIME_GONE_FOR_HOST : MEMBER_TIME_GONE_FOR_CUSTOMER;
  // The host proposed another time to its customer (plans/69-home-page-in-order.md, choice P): no other request was accepted.
  if (booking.stage === "passed_over" && booking.endedReason === PASSED_OVER.proposed) return role === "host" ? hers.proposed : mine.proposed;
  if (role === "host" && booking.source !== "member" && booking.stage === "ran_out" && booking.endedReason === COULD_NOT_GO_AHEAD) return hers.ended;
  // It was waiting when she was paused for being away (plans/155): she did not decline it.
  if (role === "host" && booking.endedReason === HOST_AWAY) return hers.ended;
  // A request for a time the host kept for this customer (plans/56-a-time-for-one-person.md) becomes a call as soon
  // as it is sent, so it never waits for an answer: where the usual sentence speaks of sending or accepting, these
  // say what really happens.
  if (booking.keptTimeId && role === "customer" && booking.stage === "card") return booking.keptOver ? mine.keptOver : "";
  if (booking.keptTimeId && role === "host" && booking.stage === "accepted") return booking.keptProposed ? hers.proposedBooked : hers.keptBooked;
  if (booking.source === "member") return ofStage(role === "host" ? MEMBER_STAGE_FOR_HOST : MEMBER_STAGE_FOR_CUSTOMER, booking.stage) ?? booking.stage;
  // The card step has no sentence of its own (the founder, 14 December 2026): "My card" and the button say it. The
  // page and the app show no line for an empty sentence.
  if (role === "customer" && booking.stage === "card") return "";
  return ofStage(role === "host" ? hers.stage : mine.stage, booking.stage) ?? booking.stage;
}

/**
 * Which sentence a reason is, by the English the database keeps (plans/171, part 2, rule 4). The steps that end a
 * request write these texts (src/lib/booking/bookings.ts, src/lib/safety/blocks.ts); a test holds this list to them.
 */
const REASON_SENTENCE: Readonly<Record<string, Exclude<keyof RequestRefusals["reason"], "ownTaken" | "other">>> = {
  "the card was not entered in time": "cardNotInTime",
  [NOT_ANSWERED]: "notAnswered",
  "replaced by a newer request": "replaced",
  "your card could not be checked; please ask again with another card": "cardNotChecked",
  "that card is saved for a membership, so it cannot be used for a booking; please ask again with another card": "cardOfMembership",
  "that card is no longer saved, so it cannot be used for this request; please ask again and enter your card": "cardNoLongerSaved",
  "the host can no longer be booked": "hostNotBookable",
  "you or the host already have a request or a call at that time, or right after it": "keptTaken",
  [PASSED_OVER.taken]: "hostNotAvailable",
  [COULD_NOT_GO_AHEAD]: "couldNotGoAhead",
};
/** The one kept reason with a number in it. */
const OWN_TAKEN = /^you already have a request or a call at that time, or within (\d+) minutes of it$/;
/** The reasons this list knows, for the test that holds them to the steps that write them. */
export const KNOWN_REASONS: readonly string[] = Object.keys(REASON_SENTENCE);

/** A kept reason as a sentence: the one this list knows it as, or the reason as it was kept. */
function reasonSaid(kept: string, said: RequestSaid): string {
  const { reason } = said.refusals;
  if (Object.hasOwn(REASON_SENTENCE, kept)) return reason[REASON_SENTENCE[kept]];
  const within = OWN_TAKEN.exec(kept);
  if (within) return say(reason.ownTaken, { minutes: Number(within[1]) }, said.language);
  return say(reason.other, { reason: kept.replace(/\.$/, "") }, said.language);
}

/** Why a request that never reached an answer ended, for its customer; null when there is nothing to add. */
export function endedWords(booking: Told, role: "host" | "customer", said: RequestSaid = ENGLISH_REQUEST): string | null {
  if (role !== "customer" || booking.stage !== "ran_out" || !booking.endedReason || booking.endedReason === TIME_TAKEN) return null;
  // plans/171, part 4: a member's booking, moved later.
  if (booking.source === "member") return `${booking.endedReason} No membership time was used for it.`;
  return reasonSaid(booking.endedReason, said);
}

/** The label and the words of the price line. */
export function requestPrice(booking: Told, role: "host" | "customer", said: RequestSaid = ENGLISH_REQUEST): { label: string; words: string } {
  const byMember = booking.source === "member";
  const label = said.book.priceLabel;
  // No total to name: the price for 15 minutes and by the minute, as where the call was asked for (decision 2).
  // In the words of "Call now" (piece 2j). A host reads hers in English until part 3.
  if (booking.payAfter && booking.pricePer15Cents) return { label, words: payAfterPrice(formatMoney(booking.pricePer15Cents), formatMoney(perMinuteCents(booking.pricePer15Cents)), role, role === "customer" ? (said.now ?? ENGLISH_NOW) : ENGLISH_NOW) };
  // With member time and the rest by card (plans/169, rule 15): both parts. (plans/171, part 4: member time, moved later.)
  const parts = partsOfBooking(booking);
  if (parts) return { label, words: partPrice(parts) };
  // (plans/171, part 4: a member's booking, moved later.)
  if (byMember) return { label: "Paid from the membership", words: `${booking.lengthMinutes} minutes of membership time (${formatMoney(booking.totalCents)})` };
  return { label, words: booking.totalCents > 0 ? formatMoney(booking.totalCents) : said.book.priceNone };
}

/**
 * Said wherever a customer is told that the price of a call is held on their card (the page of a request that was
 * sent, the emails about a call that was accepted): what their bank shows while it is held. A hold that is taken
 * for a charge is how a dispute at the bank starts. It names no moment: it is also read before the card was tried.
 */
export const HOLD_NOT_CHARGE = "Your bank shows a held amount as pending: that is a hold, not a charge.";

/**
 * The same sentences in English, in the form the code had before plans/171, piece 2i: a text, or a function that
 * fills one. For the screens that are not moved yet (the host's side of a request: part 3; "Call now": piece 2j;
 * "Report" and "Block": part 4) and for the check scripts. A moved screen reads `words(language, "request")`.
 * Never listed as an area: it holds functions.
 */
export const REQUEST_WORDS = {
  hearBy: (role: "host" | "customer") => (role === "host" ? REQUEST_PAGE_WORDS.host.answerBy : REQUEST_PAGE_WORDS.hearBy),
  cardTitle: REQUEST_PAGE_WORDS.cardTitle,
  cardNotLoaded: REQUEST_PAGE_WORDS.cardNotLoaded,
  cardButton: REQUEST_PAGE_WORDS.cardButton,
  noLength: REQUEST_PAGE_WORDS.noLength,
  keptCardButton: REQUEST_PAGE_WORDS.keptCardButton,
  cardStillNeeded: REQUEST_PAGE_WORDS.cardStillNeeded,
  keptNotBooked: REQUEST_PAGE_WORDS.keptNotBooked,
  cardGivenUp: REQUEST_PAGE_WORDS.cardGivenUp,
  cardNotSaved: REQUEST_PAGE_WORDS.cardNotSaved,
  cardNotConfirmed: REQUEST_PAGE_WORDS.cardNotConfirmed,
  cardCheckAgain: REQUEST_PAGE_WORDS.cardCheckAgain,
  takeBack: REQUEST_PAGE_WORDS.takeBack,
  takeBackSure: REQUEST_PAGE_WORDS.takeBackSure,
  /**
   * What the home page says to a customer who has just asked (plans/141): the request's old address sends them there.
   * No name in it: the sentence travels in the page's address, signed for the home page, which is everybody's. With a
   * host's name in it, a host could give herself a name that reads like an instruction and pass that address around.
   * (The request box's own two sentences: src/lib/home/booking-words.ts.)
   */
  sent: BOOKING_WORDS.sent,
  sentLater: BOOKING_WORDS.sentLater,
  takeBackAskTitle: REQUEST_PAGE_WORDS.takeBackAskTitle,
  takeBackAsk: (hostName: string) => say(REQUEST_PAGE_WORDS.takeBackAsk, { host: hostName }, "en"),
  takeBackYes: REQUEST_PAGE_WORDS.takeBackYes,
  takeBackNo: REQUEST_PAGE_WORDS.takeBackNo,
  cardTooLate: REQUEST_PAGE_WORDS.cardTooLate,
  cardNotNeeded: REQUEST_REFUSALS.cardNotNeeded,
  takenBack: REQUEST_PAGE_WORDS.takenBack,
  noLongerAvailable: REQUEST_PAGE_WORDS.noLongerAvailable,
  titleNoName: REQUEST_PAGE_WORDS.titleNoName,
  /**
   * The other person where they cannot be named, inside the labels of "Report" and "Block" (plans/171, part 4:
   * those screens are moved later), and the same at the start of a sentence.
   */
  nobody: "this person",
  nobodyFirst: "This person",
  callPage: "Open the call's page",
  /** What else the call's page is for, said beside its link to the customer of an accepted call; an empty string when nothing is. */
  callPageAlso: (booking: Told) => (booking.stage !== "accepted" ? "" : booking.source === "member" ? " (this is also where you can cancel it)" : booking.totalCents > 0 && !booking.payAfter ? " (this is also where you can confirm a card by hand if yours needs attention)" : ""),
} as const;
