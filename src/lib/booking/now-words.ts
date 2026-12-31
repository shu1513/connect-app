/**
 * The sentences of "available now", kept in one place so that the website's pages and the phone app
 * say the same (plans/45-phone-apps/11-available-now.md): the host's switch and her waiting
 * requests, what a customer reads before asking for a call now, and the wait for her answer.
 *
 * Where the phone app needs other words (it has no tab to keep open, and no Hosting page), one
 * function gives both, so the two cannot drift apart unnoticed.
 *
 * The CUSTOMER's sentences are written in two words objects (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2j): `CALL_NOW_WORDS` (src/lib/home/call-now-words.ts, the area "call-now") and `NOW_CARD_TERMS_WORDS`
 * (src/lib/home/now-card-terms-words.ts, the area "now-card-terms": what a person agrees to about the card). A
 * function here is handed both in the reader's language (`NowSaid`; `nowSaid` in ./now-said.ts reads them for a
 * language), and says English when it is handed none.
 *
 * The HOST's sentences are the area "available-now" (src/lib/home/available-now-words.ts, piece 3q), with what she
 * agrees to by sliding it on in the area "available-now-terms" (./available-now-terms.ts) and what the switch is
 * refused with in "available-now-refusals" (./available-now-refusals.ts). `NOW_WORDS` below still says them in
 * English under their old names, and holds the few that are in no area, each with the reason beside it.
 *
 * Plain words only, with nothing of the server in them: the website's live panels run in the
 * browser and read this file too. (So an amount of money is handed in already written, "$40.00".)
 */
import type { Part } from "./book-words";
import { NOW, PAY_AFTER } from "./now-rules";
import { PASSED_OVER, PREPAID_REASON_START } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";
import { AVAILABLE_NOW_TERMS } from "./available-now-terms";
import { answerWithinCut, AVAILABLE_NOW_WORDS as HOST_NOW, cannotSaid, introSaid, requestsHeadingSaid } from "@/lib/home/available-now-words";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { BLOCKING_WORDS } from "@/lib/safety/block-sentences";
import { declineAndBlockSureSaid, ENGLISH_BLOCK } from "@/lib/safety/block-words";
import { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { HOST_REQUESTS_WORDS, requestNoLengthSaid } from "@/lib/home/host-requests-words";
import { NOW_CARD_TERMS_WORDS } from "@/lib/home/now-card-terms-words";
import { gapIn } from "@/lib/home/row-gap";
import { say, type Values } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";

type Where = "website" | "app";

/** The words these functions say to a customer, in one reader's language: the box's own, and the card terms of a call now. */
export type NowSaid = { now: typeof CALL_NOW_WORDS; terms: typeof NOW_CARD_TERMS_WORDS; language: string };

/** The same in English: for the screens that are not moved yet (the request's own page, the host's side), and for logs and checks. */
export const ENGLISH_NOW: NowSaid = { now: CALL_NOW_WORDS, terms: NOW_CARD_TERMS_WORDS, language: "en" };

/**
 * The wait while it rings for her, as a screen draws it: who is asked, the two sentences about her time (`theyHave`
 * still has its blank `{clock}`: the screen counts down and fills it each second), and what to do meanwhile.
 *
 * `before`, `after` and `up` are the same sentences cut for the phone apps, which write the clock between the
 * first two and have always been sent them so: what stands before the clock, what stands after it up to the next
 * sentence, and "time is up" up to the next sentence. A translation that puts the clock elsewhere is cut where
 * its own clock stands.
 */
export function nowWaitWords(said: NowSaid, where: Where) {
  const { theyHave, theirTimeUp, row } = said.now;
  const at = theyHave.indexOf("{clock}");
  const gap = gapIn(row);
  return {
    theyHave,
    theirTimeUp,
    keepOpen: where === "app" ? said.now.keepAppOpen : said.now.keepPageOpen,
    row,
    before: at < 0 ? theyHave : theyHave.slice(0, at),
    after: `${at < 0 ? "" : theyHave.slice(at + "{clock}".length)}${gap}`,
    up: `${theirTimeUp}${gap}`,
  };
}

/** Who is being asked, over the wait: "Asking Maya…". */
export function askingSaid(said: NowSaid, hostName: string): string {
  return say(said.now.asking, { host: hostName }, said.language);
}

/** In the box's place when she cannot be asked right now: "Maya is not available right now". */
export function goneSaid(said: NowSaid, hostName: string): string {
  return say(said.now.gone, { host: hostName }, said.language);
}

/** The button of the step with a tick box, in a phone app that still has one. (The website's box has "Call now".) */
export function nowButton(said: NowSaid, paid: boolean): string {
  return paid ? said.now.saveCardAndAsk : said.now.askNow;
}

const ENGLISH_WAIT = nowWaitWords(ENGLISH_NOW, "website");

/**
 * In English, in the form the code had before plans/171, pieces 2j and 3q: a text, or a function that fills one.
 * Both sides read their words objects, for the screens that are not moved yet and for the check scripts; a moved
 * screen reads `words(language, "call-now")` or `words(language, "available-now")`.
 * Never listed as an area: it holds functions.
 */
export const NOW_WORDS = {
  // --- The host's side: the English of the areas "available-now" and "available-now-terms" (piece 3q) ---
  // Under the names the code had before, for the check scripts and the tests. A moved screen reads
  // `words(language, "available-now")`; the slide's name is a host card's word (the area "host-card").
  title: HOST_CARD_WORDS.availableNow,
  /** What it is, behind the "i": short (the founder, 20 December 2026: "it is still too much text"; plans/153, part 5). */
  intro: introSaid(HOST_NOW, NOW.answerMinutes, "en"),
  /** In place of the switch, for a host who cannot be booked at all yet, or cannot be paid yet. */
  notTakingCalls: cannotSaid(HOST_NOW, "paused", "website", "en"),
  notApproved: cannotSaid(HOST_NOW, "notApproved", "website", "en"),
  noPayout: (where: Where) => cannotSaid(HOST_NOW, "noPayout", where, "en"),
  onHeading: HOST_NOW.onHeading,
  /** While the period that runs was started somewhere else (decision 2): this place only shows it. */
  elsewhere: (where: Where) => (where === "app" ? HOST_NOW.elsewhereApp : HOST_NOW.elsewhereWebsite),
  /** What the slide is called, for a screen reader: it has no words of its own beside it. */
  slide: HOST_CARD_WORDS.availableNow,
  about: HOST_NOW.about,
  offHeading: HOST_NOW.offHeading,
  lapsed: (where: Where) => (where === "app" ? HOST_NOW.lapsedApp : HOST_NOW.lapsedWebsite),
  requestsHeading: (count: number) => requestsHeadingSaid(HOST_NOW, count, "en"),
  /** The countdown of one request, as the phone apps were always sent it: the clock ("1:05") stands between the two. */
  answerWithinBefore: answerWithinCut(HOST_NOW).before,
  answerWithinAfter: `${answerWithinCut(HOST_NOW).after} `,
  declined: HOST_REQUESTS_WORDS.declined,
  /** For a host who charges, while a call now is paid for after the call (plans/85, decisions 11 and 18): behind the "i" beside the slide. */
  payAfterHost: AVAILABLE_NOW_TERMS.payAfterHost,
  payAfterHostFee: AVAILABLE_NOW_TERMS.payAfterHostFee,

  // --- The host's side: what no screen draws any more ---
  // Each is still sent to the phone apps, whose own check of an answer asks for a text in its place, and none is
  // drawn by the website or by an app of today (the founder, 19 to 21 December 2026: less to read; plans/153). So
  // they are in no area, and are not handed out for translating.
  /** What keeps it on, while this phone's own period runs. */
  keepOpen: "Keep the app open: leaving it switches this off.",
  offWords: 'Slide this on when you can take a call right away. Your page then shows "Available now".',
  switchOnFirst: "Switch on availability to receive requests.",
  /** Once drawn behind the countdown. */
  acceptHint: "Accepting starts the call and takes you to it.",
  /** The box that said a request arrived while another screen was in front: the request's own box comes up now (plans/89, decision 15). `words` is drawn, on the apps' home screen. */
  arrived: { title: "A request for a call now", words: say(HOST_NOW.arrived.words, { minutes: NOW.answerMinutes }, "en"), open: HOST_NOW.arrived.open, later: "Later" },

  // --- The host's side: blocking the person who asks ---
  // The sentences stand in the area "block" (plans/171, part 4, piece 4g; src/lib/safety/block-sentences.ts, under
  // `now`), with "No" from the area "ended": here in English under their old names. (No screen offers "Decline and
  // block" since 20 December 2026; the step and its words stay for a page or a copy of the app that still does.)
  declineAndBlock: BLOCKING_WORDS.now.declineAndBlock,
  /** Asked before declining and blocking. (The app has no account page with the blocks on it yet.) */
  blockSure: (name: string, where: Where) => declineAndBlockSureSaid(ENGLISH_BLOCK, name, where === "app" ? "app" : "web"),
  blockYes: BLOCKING_WORDS.now.yes,
  blockNo: ENGLISH_BLOCK.shared.no,
  blockFailed: BLOCKING_WORDS.now.failed,
  blockAgain: BLOCKING_WORDS.now.again,
  declinedAndBlocked: BLOCKING_WORDS.now.done,

  // The line of one such request in the list "Requests for calls" and on Home, which follows the customer's name
  // there: that list's own sentence (the area "host-requests"), in English. `perHour`: "$100.00".
  payAfterRequest: (perHour: string) => requestNoLengthSaid(HOST_REQUESTS_WORDS, perHour, "en"),

  // --- The customer's side: the English of the areas "call-now" and "now-card-terms" ---
  /** The one button under "Available now" on her page, where such a call is offered. */
  callNow: CALL_NOW_WORDS.callNow,
  goneTitle: (hostName: string) => goneSaid(ENGLISH_NOW, hostName),
  goneBack: CALL_NOW_WORDS.goneBack,
  callTitle: (hostName: string) => say(CALL_NOW_WORDS.title, { host: hostName }, "en"),
  pointsTitle: CALL_NOW_WORDS.pointsTitle,
  /** The button of the step with a tick box, in a phone app that still has one. (The website's box has "Call now": `callNow`.) */
  button: (paid: boolean) => nowButton(ENGLISH_NOW, paid),
  /**
   * The website's box under "Available now" (plans/151-call-now-starts-at-accept.md, part 5): the one line in view
   * under the price, and what stands beside a saved card that cannot pay for a call now (a prepaid card).
   */
  nothingNow: NOW_CARD_TERMS_WORDS.nothingNow,
  notForNow: CALL_NOW_WORDS.notForNow,
  /** The wait for the host's answer: the clock stands between the first two. */
  asking: (hostName: string) => askingSaid(ENGLISH_NOW, hostName),
  theyHaveBefore: ENGLISH_WAIT.before,
  theyHaveAfter: ENGLISH_WAIT.after,
  theirTimeUp: ENGLISH_WAIT.up,
  whileWaiting: (where: Where) => nowWaitWords(ENGLISH_NOW, where).keepOpen,
} as const;

/** One point as a page draws it: the sentence cut at its marks, its blanks filled. */
const partsIn = (said: NowSaid, sentence: string, values: Values = {}): Part[] => sentenceParts(sentence, values, {}, said.language);

/**
 * What a customer reads before asking a host who does not charge for a call now: how it goes. (A host who
 * charges has sentences of her own, `payAfterPoints` below.)
 */
export function nowPoints(input: { hostName: string; hostToo: boolean; where: Where }, said: NowSaid = ENGLISH_NOW): Part[][] {
  const words = said.now.points;
  const points: Part[][] = [
    partsIn(said, words.acceptNoCharge, { host: input.hostName, minutes: NOW.answerMinutes }),
    // His waiting page, or the app's wait, turns into the call by itself, camera and microphone on (plans/151, parts 2 and 3): he is told before he asks.
    partsIn(said, input.where === "app" ? words.startsApp : words.startsTab),
    partsIn(said, words.cancel),
  ];
  if (input.hostToo) points.push(partsIn(said, words.hostToo));
  return points;
}

// ---------------------------------------------------------------------------
// A call now with no length, paid for after the call (plans/85-call-now-pay-after.md)
// ---------------------------------------------------------------------------

/**
 * The price wherever such a call is offered (decision 2): by the minute as the customer reads it, per hour as the
 * host reads it on his request (plans/194, part 5). Both amounts are handed in written out: "$100.00", "$1.67".
 */
export function payAfterPrice(perHour: string, perMinute: string, role: "host" | "customer" = "customer", said: NowSaid = ENGLISH_NOW): string {
  const price = role === "host" ? say(said.now.priceHost, { perHour }, said.language) : say(said.now.price, { perMinute }, said.language);
  // That the customer pays for the minutes is one of the sentences he agrees to: said once, in the card terms, and joined on as they join.
  return role === "host" ? say(said.now.row, { before: price, next: said.now.customerPays }, said.language) : say(said.terms.row, { before: price, next: said.terms.payForMinutes }, said.language);
}

/** On the host's page, under "Available now", in place of the sentence that asks for a length. */
export function payAfterOffer(hostName: string, said: NowSaid = ENGLISH_NOW): string {
  return say(said.now.offer, { host: hostName, minutes: NOW.answerMinutes }, said.language);
}

/**
 * What a customer reads before asking for such a call: how it goes, and everything about the money. The points
 * about the money are part of the card terms (the area "now-card-terms").
 */
export function payAfterPoints(input: { hostName: string; per15: string; perMinute: string; hostToo: boolean; where: Where }, said: NowSaid = ENGLISH_NOW): Part[][] {
  const { terms } = said;
  const words = said.now.points;
  const host = input.hostName;
  const points: Part[][] = [
    partsIn(said, words.accept, { host, minutes: NOW.answerMinutes }),
    // His waiting page, or the app's wait, turns into the call by itself, camera and microphone on (plans/151, parts 2 and 3): he is told before he asks.
    partsIn(said, input.where === "app" ? words.startsApp : words.startsTab),
    // (No free minute after her yes any more, plans/151: the call has started then, as on a phone. What he pays for is said below: the time both are in it.)
    partsIn(said, words.cancelThenEnd),
    partsIn(said, words.noLength, { host, hours: PAY_AFTER.longestMinutes / 60, gap: PAY_AFTER.gapMinutes }),
  ];
  if (input.hostToo) points.push(partsIn(said, words.hostToo));
  points.push(
    // (Its last sentence, about a prepaid card, is a sentence of its own: the box says it again when a request ended at one.)
    [...partsIn(said, terms.nothingCharged, { host }), gapIn(terms.row), ...partsIn(said, terms.noPrepaid)],
    // (One of the card terms: it keeps the price for 15 minutes beside the price by the minute until the lawyer answers, plans/194, part 5.)
    partsIn(said, terms.youPay, { host, per15: input.per15, perMinute: input.perMinute }),
    partsIn(said, terms.bankAsked, FIRST_PART),
    partsIn(said, terms.bankSaysNo),
  );
  return points;
}

/**
 * The first part of the call, as both card wordings say it since "2026-12-pay-after-d" (plans/152, part 3): 75
 * minutes for a known card (src/lib/booking/known-card.ts; the Payment Terms, section 4a.5, say which card that is).
 */
const FIRST_PART = { first: PAY_AFTER.firstMinutes, known: PAY_AFTER.knownFirstMinutes };

/** The sentences of the card terms one after the other, as one paragraph. */
function inARow(said: NowSaid, sentences: readonly string[]): string {
  return sentences.reduce((before, next) => say(said.terms.row, { before, next }, said.language));
}

/**
 * What stands under "Card terms" in the website's box (plans/151-call-now-starts-at-accept.md, part 5): there is
 * no tick box, and pressing "Call now" is the agreement. `card`: one typed now (`"new"`), or a saved card by its
 * name ("Visa ending 4242"). Part of the wording `PAY_AFTER_CARD_VERSION` names (rules.ts): change that version
 * when these words change. The button is named as it stands on the reader's screen.
 */
export function payAfterCardTermsMore(per15: string, perMinute: string, card: "new" | { label: string }, said: NowSaid = ENGLISH_NOW): string {
  const { terms, language } = said;
  const button = said.now.callNow;
  const allow = card === "new" ? say(terms.allowNew, { button, app: APP_NAME, per15, perMinute }, language) : say(terms.allowSaved, { button, app: APP_NAME, card: card.label, per15, perMinute }, language);
  return inARow(said, [allow, terms.notHeld, terms.noFixedLength, say(terms.bankHolds, FIRST_PART, language), terms.chargedAfter, terms.ifNotPaid, terms.removeCard, terms.fourteenDays]);
}

/**
 * The same agreement as a phone app with a tick box shows it, until the apps have the box of part 5: the words
 * beside the box a customer ticks there. What that screen shows must be true, and a card typed there is saved too;
 * `full`: unless the account already has all the cards it can keep, and the card is then one of this call only.
 * Part of the wording `PAY_AFTER_CARD_VERSION` names.
 */
export function payAfterCardTickWords(per15: string, perMinute: string, full = false, said: NowSaid = ENGLISH_NOW): string {
  const { terms, language } = said;
  const kept = full ? [say(terms.tickOnce, { app: APP_NAME }, language)] : [say(terms.tickSave, { app: APP_NAME }, language), terms.tickRemove];
  return inARow(said, [...kept, terms.tickNotHeld, say(terms.tickCosts, { per15, perMinute }, language), say(terms.tickBank, { app: APP_NAME, ...FIRST_PART }, language), terms.tickIfNotPaid, terms.tickFourteenDays]);
}

/**
 * How a request that ended at its card is said in the box, from the reason written on it ("a prepaid card cannot…"):
 * the card terms' own sentence that such a card cannot be used, then which card can.
 */
export function prepaidInBox(said: NowSaid): string {
  return say(said.terms.row, { before: said.terms.noPrepaid, next: said.now.otherCard }, said.language);
}
export const PREPAID_IN_BOX = prepaidInBox(ENGLISH_NOW);

/**
 * The reason is kept in English where it is written down (the database, an email); the box looks its sentence up.
 * One it does not know is shown as it was stored, as a whole sentence. (What a call now itself refused with is
 * looked up before this, where the server's translation files can be read: `endedInBoxFor` in ./now-said.ts.)
 */
export function endedInBox(reason: string | null, said: NowSaid = ENGLISH_NOW): string {
  // The prepaid refusal is a long sentence where it is kept (it is also read in a message); in the box, under the
  // card that was just typed, the short one is enough.
  if (reason?.startsWith(PREPAID_REASON_START)) return prepaidInBox(said);
  // A request that ended the old way, before plan 135: said in today's words, never "accepted another request".
  const words = (reason === PASSED_OVER.anotherRequest ? PASSED_OVER.taken : (reason ?? "")).trim().replace(/\.$/, "");
  return words ? `${words[0].toUpperCase()}${words.slice(1)}.` : said.now.notSent;
}

/** A countdown as the pages write it: "1:05". */
export function clockOf(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
