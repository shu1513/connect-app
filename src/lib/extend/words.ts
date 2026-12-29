/**
 * Asking for more time during a call (plans/09-more-time.md): how each of the customer's choices is paid, and
 * the functions that pick and fill the sentences of the bar. One set for the website's call screen
 * (src/app/calls/[id]/call-room.tsx) and for the phone app, which is sent them
 * (plans/45-phone-apps/09b-during-the-call.md). Plain words, nothing of the server in them: the one reckoning is
 * the price of the extra minutes, by the one rule for it (rules.ts).
 *
 * The sentences themselves are written in three words objects (plans/171-the-app-in-your-language/
 * 02-a-customers-way.md, piece 2m): `MORE_TIME_WORDS` (./more-time-words.ts, the area "more-time"),
 * `MORE_TIME_TERMS` (./more-time-terms.ts, the area "more-time-terms": what more time costs, which a person
 * agrees to by pressing) and `MORE_TIME_REFUSALS` (./refusal-words.ts, the area "more-time-refusals"). A function
 * here is handed them in the reader's language (`MoreTimeSaid`; `moreTimeSaid` in ./more-time-said.ts reads them
 * for a language). `ENGLISH_MORE_TIME` is the same in English: for logs and checks.
 *
 * Both people of a call read the bar, each in their own language: the customer who asks and the host who answers.
 */
import { extensionPriceCents, MAX_EXTENSION_MINUTES, MIN_EXTENSION_MINUTES, tooSmallForCard } from "./rules";
import { moneyText } from "@/lib/format";
import { CARD_TERMS_WORDS } from "@/lib/home/card-terms-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { MORE_TIME_TERMS, type MoreTimeTerms } from "./more-time-terms";
import { MORE_TIME_WORDS, type MoreTimeWords } from "./more-time-words";
import { MORE_TIME_REFUSALS } from "./refusal-words";

export { MORE_TIME_WORDS, MORE_TIME_TERMS };

const dollars = moneyText;

/**
 * The words these functions say, in one reader's language: the bar's own, what more time costs, "You can add up
 * to 7 more minutes." (a sentence of the refusals, which stands there once), and how two sentences follow each
 * other in one line (a sentence of the card terms, `row`, which stands there once).
 */
export type MoreTimeSaid = { words: MoreTimeWords; terms: MoreTimeTerms; upTo: string; row: string; language: Language };

/** The same in English. */
export const ENGLISH_MORE_TIME: MoreTimeSaid = { words: MORE_TIME_WORDS, terms: MORE_TIME_TERMS, upTo: MORE_TIME_REFUSALS.upTo, row: CARD_TERMS_WORDS.row, language: ENGLISH };

/** What the customer may add right now, as the server says it: how many minutes fit, the call's price, and for a member's call how many minutes the membership covers. */
export type MoreTimeChoices = { fits: number; pricePer15Cents: number; membershipCovers?: number; /** The money of the call's price (plans/182, part 6); US dollars when it is not said. */ currency?: string };

/** What a screen showed for a request on a member's call, sent along so the server never charges a way or a price that was not shown. */
export type Shown = { paidFrom: "membership" } | { paidFrom: "card"; priceCents: number };

/** How a request of these minutes would be paid: nothing to pay (a free call), from the membership's month, or by card. */
export function wayOf(choices: MoreTimeChoices, minutes: number): "free" | "membership" | "card" {
  if (choices.pricePer15Cents <= 0) return "free";
  // A call booked with a membership: a request the membership covers is paid from it; a longer one by card, all of it.
  return choices.membershipCovers !== undefined && minutes <= choices.membershipCovers ? "membership" : "card";
}

/** Whether these minutes can be asked for at all: not when they would be paid by card and cost less than a card can be charged. */
export function canBeAsked(choices: MoreTimeChoices, minutes: number): boolean {
  return !(wayOf(choices, minutes) === "card" && tooSmallForCard(choices.pricePer15Cents, minutes, choices.currency));
}

/** What goes back to the server with the press, for a call booked with a membership; nothing for any other call. */
export function shownFor(choices: MoreTimeChoices, minutes: number): Shown | undefined {
  if (choices.membershipCovers === undefined) return undefined;
  return minutes <= choices.membershipCovers ? { paidFrom: "membership" } : { paidFrom: "card", priceCents: extensionPriceCents(choices.pricePer15Cents, minutes) };
}

/** The price of these minutes by card, written out: "$6.67". */
const priceOf = (choices: MoreTimeChoices, minutes: number) => dollars(extensionPriceCents(choices.pricePer15Cents, minutes), choices.currency);

/** On a button: "+5 min", "+5 min $6.67", "+5 min · from your membership", "+5 min · $6.67 by card". */
export function choiceSaid(said: MoreTimeSaid, choices: MoreTimeChoices, minutes: number): string {
  const way = wayOf(choices, minutes);
  if (way === "free") return say(said.words.choice, { minutes }, said.language);
  if (way === "membership") return say(said.terms.choiceFromMembership, { minutes }, said.language);
  // By card. On a call booked with a membership the button says so, because its other choices are not.
  return say(choices.membershipCovers !== undefined ? said.terms.choiceByCard : said.terms.choice, { minutes, price: priceOf(choices, minutes) }, said.language);
}

/**
 * On the website, after the field for a number under "Other": "minutes", and once the number typed can be asked
 * for on a call with a price, what it costs or how it is paid: "minutes ($6.67)", "minutes ($6.67 by card)",
 * "minutes (from your membership)". `minutes`: null while what is typed cannot be asked for.
 */
export function typedSaid(said: MoreTimeSaid, choices: MoreTimeChoices, minutes: number | null): string {
  const way = minutes === null ? "free" : wayOf(choices, minutes);
  if (minutes === null || way === "free") return said.words.typed;
  if (way === "membership") return said.terms.typedFromMembership;
  return say(choices.membershipCovers !== undefined ? said.terms.typedByCard : said.terms.typed, { price: priceOf(choices, minutes) }, said.language);
}

/** "You can add up to 7 more minutes." before how it is paid, when less fits than the most one request may ask for; else how it is paid alone. */
export function afterUpTo(said: MoreTimeSaid, fits: number, how: string): string {
  return fits < MAX_EXTENSION_MINUTES ? say(said.row, { before: say(said.upTo, { fits }, said.language), next: how }, said.language) : how;
}

/** Under the choices: how much fits (when it is less than the most one request may ask for), and how it is paid. */
export function smallSaid(said: MoreTimeSaid, choices: MoreTimeChoices): string {
  const how =
    choices.membershipCovers !== undefined
      ? choices.membershipCovers >= MIN_EXTENSION_MINUTES
        ? say(said.terms.memberCovers, { minutes: choices.membershipCovers }, said.language)
        : said.terms.memberByCard
      : choices.pricePer15Cents > 0
        ? said.terms.byCard
        : said.words.free;
  return afterUpTo(said, choices.fits, how);
}

/**
 * For the phone app, which is sent every number it may ask for: said when the number typed under "Other" is not
 * one of them. Those numbers are always one unbroken run, and the sentence names only the run, never how it is paid.
 */
export function otherRangeSaid(said: MoreTimeSaid, from: number, to: number): string {
  return from === to ? say(said.words.otherOnly, { only: from }, said.language) : say(said.words.otherRange, { from, to }, said.language);
}

/** "Asked for 10 more minutes. Waiting for Maya.": the customer's line while the host has not answered. */
export function waitingSaid(said: MoreTimeSaid, minutes: number, host: string): string {
  return say(said.words.waiting, { minutes, host }, said.language);
}

/** What became of a request that was not accepted, by the state it ended in. */
export function endedSaid(said: MoreTimeSaid, status: string, host: string): string {
  if (status === "declined") return say(said.words.endedDeclined, { host }, said.language);
  if (status === "ran_out") return say(said.words.endedRanOut, { host }, said.language);
  return said.words.endedOther;
}

/** The host's question: "Sam asks for 10 more minutes ($13.33 more)." */
export function asksSaid(said: MoreTimeSaid, customer: string, minutes: number, priceCents: number, currency?: string): string {
  return priceCents > 0 ? say(said.terms.asks, { customer, minutes, price: dollars(priceCents, currency) }, said.language) : say(said.words.asks, { customer, minutes }, said.language);
}

/** "10 minutes added.": said for a moment after the call's end has moved later. */
export function addedSaid(said: MoreTimeSaid, minutes: number): string {
  return say(said.words.added, { minutes }, said.language);
}
