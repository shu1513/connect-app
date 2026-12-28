/**
 * A host's page's own sentences that both the website's page and the phone app show
 * (plans/45-phone-apps/05-search-and-a-hosts-page.md), kept in one place so the two say the same.
 *
 * What a visitor reads on her page is said in the reader's language since plans/171, piece 2e: those sentences
 * are `HOST_WORDS` (src/lib/home/host-words.ts, which the phone apps read too). What is left here is what needs
 * the price rules, what only an older copy of the app or a chat app's preview reads (English), and a membership's
 * lines (part 4 of that plan).
 */
// From the plain file, not from payments/access.ts, which opens the database as it loads (plans/71-link-preview.md).
import { moneyText } from "@/lib/format";
import { HOST_WORDS, lengthChoiceSaid } from "@/lib/home/host-words";
import { ENGLISH } from "@/lib/home/languages";
import { aboutSaid, LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { bookedTotalCents } from "@/lib/payments/pricing";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { ENGLISH_MEMBER_TIME, type MemberTimeSaid } from "@/lib/membership/time-words";

const CANCEL_RULE: Record<number, string> = {
  0: "Free to cancel any time before the call starts.",
  60: "Free to cancel until 1 hour before the call starts.",
  720: "Free to cancel until 12 hours before the call starts.",
  1440: "Free to cancel until 24 hours before the call starts.",
};

/**
 * "$20.00 per 15 minutes", or that the call is free. English on purpose: her page has not shown it since 14
 * December 2026. It is read by a copy of the app from before then (which names no language, and is answered in
 * English) and by the card a chat app makes from her link (which names none either).
 */
export function priceWords(pricePer15Cents: number, currency?: string): string {
  return pricePer15Cents === 0 ? "Free private video call" : `${moneyText(pricePer15Cents, currency)} per 15 minutes`;
}

/** What the call is, and until when it can be cancelled for free. English on purpose, as `priceWords`: only a copy of the app from before 14 December 2026 shows it. */
export function callWords(freeCancelMinutes: number): string {
  return `A private one-on-one video call. ${CANCEL_RULE[freeCancelMinutes] ?? ""}`.trim();
}

/**
 * One length in a list to choose from, in the reader's language: "30 minutes, $40.00". (Since 14 December 2026 the
 * lengths are where a host's page says her price: the price box left the page.) `said`: the areas "host-page" and
 * "lengths" as the page says them to its reader.
 */
export function lengthChoiceIn(said: { page: typeof HOST_WORDS; lengths: typeof LENGTH_WORDS }, minutes: number, pricePer15Cents: number, language: string, currency?: string, rough?: Rough): string {
  return lengthChoiceSaid(said.page, lengthSaid(said.lengths, minutes, language), lengthPriceIn(said.lengths, minutes, pricePer15Cents, language, currency, rough), language);
}

/**
 * The writer of the rough figure for the page's reader (plans/182, part 13; `src/lib/rates/reader.ts`): the figure
 * for an amount in one money ("US$52"), or nothing. Only its shape is named here, so this file opens no database.
 */
export type Rough = (cents: number, currency: string | null | undefined) => string | null;

/**
 * The price of one length with the rough figure in the reader's own money behind it, where the reader has
 * another money than the price: "A$40.00 (about US$26)". With no figure it is `lengthPrice`.
 */
export function lengthPriceIn(lengths: typeof LENGTH_WORDS, minutes: number, pricePer15Cents: number, language: string, currency?: string, rough?: Rough): string {
  const price = lengthPrice(minutes, pricePer15Cents, currency);
  return pricePer15Cents > 0 && rough ? aboutSaid(lengths, price, rough(bookedTotalCents(pricePer15Cents, minutes * 60), currency), language) : price;
}

/** The same in English: "30 minutes, $40.00", or "30 minutes, free". For a screen whose own sentences have not been moved yet (plans/171: the box of a call now). */
export function lengthChoice(minutes: number, pricePer15Cents: number, currency?: string): string {
  return lengthChoiceIn({ page: HOST_WORDS, lengths: LENGTH_WORDS }, minutes, pricePer15Cents, ENGLISH, currency);
}

/**
 * The price of one length, as it stands on the right of its row on a host's page (plans/146-three-typed-call-lengths.md): "$40.00".
 * Money reads the same in every language. ("free" only for a host page from before 19 November 2026, when a price
 * of zero was still allowed: no host has one now, and that one old word is not handed out for translating.)
 */
export function lengthPrice(minutes: number, pricePer15Cents: number, currency?: string): string {
  return pricePer15Cents > 0 ? moneyText(bookedTotalCents(pricePer15Cents, minutes * 60), currency) : "free";
}

/** The button that led down to the calendar of open times (plans/75-easier-to-use.md, choice A). The website has no such button since 14 December 2026 (plans/120); an app built before still shows its own. */
export const SEE_TIMES = "See open times";

/** The button under the times of a chosen day, once a time is pressed: it goes on to the page where the call is asked for (the founder, 14 December 2026). */
export const RESERVE = "Reserve";

// The heading over the calendar of her open times ("Book a one-on-one call with Maya": the founder, 18 December
// 2026; before, "Maya's availability") and why nothing can be asked for are `askTitleSaid` and `notTakingSaid`,
// beside their sentences in src/lib/home/host-words.ts.

/**
 * Under "is not taking calls at the moment", to a member of hers whose paid month is running
 * (plans/155-away-pause-invitation-and-note.md, rule 6a; the founder, 20 December 2026: "we should let the member
 * know that his unused minutes or money would be refunded at the end of the month"). He gets no email about her
 * pause, so this is where he reads it. The moment is the end of his month, written in the reader's own time. It
 * stands with the time and not with the card: the money is sent then, and his bank may take a few days.
 *
 * A sentence of the area "member-time-terms" (plans/171, part 4, piece 4c), as the next two functions' are of
 * "member-time": each is handed them in the reader's language (`MemberTimeSaid`), and says English without.
 */
export function memberUnusedBack(endsAt: Date, said: MemberTimeSaid = ENGLISH_MEMBER_TIME): Array<string | { time: string }> {
  return sentenceParts(said.terms.unusedBack, {}, { when: endsAt.toISOString() }, said.language).map((part) => (typeof part === "string" || "time" in part ? part : part.bold));
}

export const ASK_WORDS = {
  /** Stood under the heading when she can be asked. Shown nowhere since 14 December 2026 (plans/120): that a host has to accept is said where the call is asked for. Kept for the check scripts that name the old page. */
  notReserved: (displayName: string) => `This sends a request. It does not reserve the time: others may ask for it too, and ${displayName} chooses.`,
  /** In English, for a screen whose own sentences have not been moved yet ("Next call with …"): her page reads it from `HOST_WORDS` in its reader's language. */
  noTimes: HOST_WORDS.noTimes,
} as const;

/** The lines about a membership that is not (or not yet) running. */
export function membershipStateWords(status: "joining" | "unpaid" | "paused", said: MemberTimeSaid = ENGLISH_MEMBER_TIME): string {
  return said.words.state[status];
}

/**
 * The words of the way from a host's page to the viewer's own membership with her: what waits
 * there, by where the membership stands. "see": only that it can be looked at (the phone app,
 * where the apps' switch does not allow the step the other words name).
 */
export function membershipLinkWords(status: "joining" | "unpaid" | "paused" | "active" | "see", said: MemberTimeSaid = ENGLISH_MEMBER_TIME): string {
  return status === "unpaid" ? said.payNow : said.words.link[status];
}

// The heading of a host wherever a customer chooses or books (her name, and her first account below it) is plain
// words with nothing of the server in it: it lives in heading.ts, and is handed on here with the page's other words.
export { accountFirstHeading, connectAddress, headingInOneLine, hostHeading, typedHeading, type HostHeading } from "./heading";
