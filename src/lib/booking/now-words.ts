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
 * language), and says English when it is handed none. The HOST's sentences are still written here, in English.
 *
 * Plain words only, with nothing of the server in them: the website's live panels run in the
 * browser and read this file too. (So an amount of money is handed in already written, "$40.00".)
 */
import type { Part } from "./book-words";
import { NOW, PAY_AFTER } from "./now-rules";
import { PASSED_OVER } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { NOW_CARD_TERMS_WORDS } from "@/lib/home/now-card-terms-words";
import { say, type Values } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";

type Where = "website" | "app";

/** The words these functions say to a customer, in one reader's language: the box's own, and the card terms of a call now. */
export type NowSaid = { now: typeof CALL_NOW_WORDS; terms: typeof NOW_CARD_TERMS_WORDS; language: string };

/** The same in English: for the screens that are not moved yet (the request's own page, the host's side), and for logs and checks. */
export const ENGLISH_NOW: NowSaid = { now: CALL_NOW_WORDS, terms: NOW_CARD_TERMS_WORDS, language: "en" };

/** What stands between two sentences that follow one another in one line, as the reader's language writes it (`row`: "{before} {next}"). */
function gapIn(row: string): string {
  const from = row.indexOf("{before}");
  const to = row.indexOf("{next}");
  return from >= 0 && to > from ? row.slice(from + "{before}".length, to) : " ";
}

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
 * In English, in the form the code had before plans/171, piece 2j: a text, or a function that fills one. The
 * host's side is written here itself. The customer's side reads the two words objects, for the screens that are
 * not moved yet and for the check scripts; a moved screen reads `words(language, "call-now")`.
 * Never listed as an area: it holds functions.
 */
export const NOW_WORDS = {
  // --- The host's side ---
  // plans/171, part 3: a host's screen, moved later.
  title: "Available now",
  /** What it is, behind the "i": short (the founder, 20 December 2026: "it is still too much text"; plans/153, part 5). */
  intro: `People on your page can call you right away. You have ${NOW.answerMinutes} minutes to answer.`,
  /** In place of the switch, for a host who cannot be booked at all yet, or cannot be paid yet. */
  /** She is paused for missed calls (plans/99-host-misses-calls.md): the box on her home page says why and how to start again. */
  notTakingCalls: "You are not taking calls at the moment, so you cannot be available now.",
  notApproved: "To be available now, your profile must be approved and your calendar set up (at least one call length and some hours).",
  /** The same place on the home page, for a host who has hidden her page herself (plans/88-available-now-on-home.md): the button's name is the Hosting page's. */
  pageHidden: 'Your page is hidden, so nobody can ask you for a call. To be available now, press "Stop hiding my profile" on the Hosting page.',
  /** Said to a host who presses the switch while a call of hers is under way: nobody could be offered "Call now" then (plans/61-walk-findings.md). */
  callUnderWay: "You have a call under way. You can be available now when it is over.",
  /** In the 10 minutes before something she is taken for (plans/85-call-now-pay-after.md, decision 12). `time`: its start, as "2:00 PM". */
  bookedSoon: (time: string) => `You have a booked call at ${time}. You can be available now after it.`,
  noPayout: (where: Where) => (where === "app" ? "Finish your payout setup before you can be available now." : "Finish your payout setup on the Hosting page first."),
  onHeading: "You are available now",
  /**
   * What keeps it on, while this phone's own period runs. Drawn nowhere any more (the founder, 20 December 2026:
   * "we can remove the box text ... it is common sense"; plans/153-after-a-call-less-to-read.md, part 5). Still sent
   * to the apps, for a copy that is not updated: it draws the line and will not take an answer without one.
   */
  keepOpen: "Keep the app open: leaving it switches this off.",
  /** The same line while the period that runs was started somewhere else (decision 2): this place only shows it. */
  elsewhere: (where: Where) =>
    where === "app"
      ? "You switched this on somewhere else: in a browser, or on another phone. Only that place keeps it going. This screen shows it, and you can switch it off here."
      : "You switched this on somewhere else: in another tab, or on your phone. Only that place keeps it going. You can switch it off here.",
  /** What the slide is called, for a screen reader: it has no words of its own beside it. */
  slide: "Available now",
  /** What the small "i" beside the slide in the top bar is called, for a screen reader: it opens the explanation (plans/88-available-now-on-home.md). */
  about: "What is Available now?",
  /** Folds the explanation away again. */
  close: "Close",
  /** In the explanation, while this tab keeps her on and the server has not answered for a while. */
  stale: `${APP_NAME} has not heard from this tab for a while. Check your internet connection: you may no longer be shown as available.`,
  offHeading: "You are not available right now",
  offWords: 'Slide this on when you can take a call right away. Your page then shows "Available now".',
  /**
   * Said when this place's own period has ended without the host sliding it off here (plans/84-available-now-slide.md,
   * decision 4): one sentence that names the ways it happens.
   */
  lapsed: (where: Where) =>
    where === "app"
      ? "Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when you leave the app, when the connection drops, and when you switch it off somewhere else. You can slide it on again."
      : "Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when the connection drops, when this tab stays hidden for a few minutes, and when you switch it off somewhere else. You can slide it on again.",
  requestsHeading: (count: number) => `Asking for a call now (${count})`,
  nobodyYet: "Nobody yet. This page updates by itself.",
  switchOnFirst: "Switch on availability to receive requests.",
  /** The countdown of one request: the clock ("1:05") stands between the two. */
  answerWithinBefore: "Answer within ",
  answerWithinAfter: ". ",
  timeUp: "Time is up; this request is ending. ",
  acceptHint: "Accepting starts the call and takes you to it.",
  accept: "Accept and start",
  decline: "Decline",
  declineAndBlock: "Decline and block",
  /** Asked before declining and blocking. (The app has no account page with the blocks on it yet.) */
  blockSure: (name: string, where: Where) => `Decline this call and block ${name}? They will not be able to ask you for a call again.${where === "app" ? "" : " You can undo a block on your account page."}`,
  blockYes: "Yes, decline and block",
  blockNo: "No",
  blockFailed: "The call was declined, but the block did not go through.",
  blockAgain: "Try the block again",
  declined: "Declined. The customer has been told.",
  declinedAndBlocked: "Declined and blocked. They cannot ask you for a call again.",
  /**
   * The website's box of people asking (plans/89-available-now-everywhere.md, decision 10): the button in the top
   * bar that brings it back after it was put aside, and what the tab's title starts with while someone is asking.
   * (The box's own "Not now" button went on 20 December 2026: plans/153-after-a-call-less-to-read.md.)
   */
  reopen: (count: number) => `Call request (${count})`,
  titleNote: "Call request",
  /** For the phone app, when a request arrives while another screen is in front. It names nobody. */
  arrived: { title: "A request for a call now", words: `Someone is asking for a call right now. You have ${NOW.answerMinutes} minutes to answer.`, open: "Show it", later: "Later" },
  notFound: "Request not found.",
  wrong: "Something went wrong. Nothing was changed. Please try again.",

  /**
   * For a host who charges, while a call now is paid for after the call (plans/85-call-now-pay-after.md, decisions
   * 11 and 18): on her "Available now" screen, behind the "i" beside the slide (plans/153, part 4: no longer in
   * view by itself), so that she can read it before she takes such a call.
   * Two short sentences (part 5): that she carries the loss and how much at most, and that the fixed card fee is
   * hers on each payment. When the bank is asked, and which card counts as known, is not said here any more.
   */
  payAfterHost: `The customer pays after the call. If their card fails, the call ends and you are not paid for up to about an hour and a quarter of it.`,
  payAfterHostFee: `The fixed card fee comes out of your share for each payment. A long call can be more than one payment.`,
  /** One waiting request for such a call, in the host's list: it has no length and no total. `per15`: "$20.00". */
  payAfterRequest: (per15: string) => `no fixed length, ${per15} per 15 minutes`,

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
 * The price wherever such a call is offered (decision 2), as the customer reads it, or as the host reads it on his
 * request. Both amounts are handed in written out: "$20.00", "$1.33".
 */
export function payAfterPrice(per15: string, perMinute: string, role: "host" | "customer" = "customer", said: NowSaid = ENGLISH_NOW): string {
  const price = say(said.now.price, { per15, perMinute }, said.language);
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
  if (reason?.startsWith("a prepaid card cannot be used for a call now")) return prepaidInBox(said);
  // A request that ended the old way, before plan 135: said in today's words, never "accepted another request".
  const words = (reason === PASSED_OVER.anotherRequest ? PASSED_OVER.taken : (reason ?? "")).trim().replace(/\.$/, "");
  return words ? `${words[0].toUpperCase()}${words.slice(1)}.` : said.now.notSent;
}

/** A countdown as the pages write it: "1:05". */
export function clockOf(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
