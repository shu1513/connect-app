/**
 * The rules of a saved card that need no database (plans/121-saved-cards.md): how a card is named, when it has
 * expired, and how many a person can keep. Read by the website and, through the app door, by the phone apps.
 */
import type { Language } from "@/lib/home/languages";
import { cardSaid, type SMALL_WORDS } from "@/lib/home/small-words";

/** How many cards one account keeps (decision 4). A card typed after that is used for its call only. */
export const MAX_SAVED_CARDS = 5;

/** A saved card as a page shows it: never more than Stripe's own words for it. */
export type CardShown = {
  id: string;
  /** "Visa ending 4242". */
  label: string;
  /** "08/29". */
  expires: string;
  expired: boolean;
  /** The card a new call uses unless another is chosen: the first in the list that has not expired. */
  first: boolean;
};

const BRANDS: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
  diners: "Diners Club",
  jcb: "JCB",
  unionpay: "UnionPay",
};

/**
 * "Visa ending 4242"; a brand Stripe names in a way this list does not know is a "Card". In the reader's language
 * (`words` is the area "small" as said to them); the brand's own name stays as it is.
 */
export function cardLabel(words: typeof SMALL_WORDS, card: { brand: string; last4: string }, language: Language): string {
  return cardSaid(words, BRANDS[card.brand], card.last4, language);
}

/** "08/29". */
export function cardExpires(card: { expMonth: number; expYear: number }): string {
  return `${String(card.expMonth).padStart(2, "0")}/${String(card.expYear % 100).padStart(2, "0")}`;
}

/** A card can be used to the end of the month on it. Judged by the calendar of UTC: a few hours either way do not matter here, the bank has the last word. */
export function cardExpired(card: { expMonth: number; expYear: number }, now: Date): boolean {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  return card.expYear < year || (card.expYear === year && card.expMonth < month);
}

/** The list as a page shows it, in the order given (the card used first on top). */
export function cardsShown(words: typeof SMALL_WORDS, cards: Array<{ id: string; brand: string; last4: string; expMonth: number; expYear: number }>, now: Date, language: Language): CardShown[] {
  let firstGiven = false;
  return cards.map((card) => {
    const expired = cardExpired(card, now);
    const first = !expired && !firstGiven;
    if (first) firstGiven = true;
    return { id: card.id, label: cardLabel(words, card, language), expires: cardExpires(card), expired, first };
  });
}

/** The page "Your cards" (the website's, and through the app door the phone apps'). */
export const YOUR_CARDS = {
  title: "Your cards",
  /** One line: what the list is for, and how a card gets into it. */
  intro: "The first card is used when you ask for a call. A card is added when you type it for a call.",
  none: "No saved card.",
  usedFirst: "used first",
  useFirst: "Use first",
  remove: "Remove",
  expires: (shown: string) => `expires ${shown}`,
  expired: (shown: string) => `expired ${shown}`,
  removed: "Card removed.",
  /** A request or a call still names the card: said once, so nobody is surprised by a charge on a card they removed. */
  removedStillNeeded: "Card removed. It is still used for the requests and calls you made with it, and is deleted after them.",
  first: "This card is now used first.",
  notFound: "That card is no longer in your account.",
} as const;
