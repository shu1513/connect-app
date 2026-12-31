/**
 * What a host's card in a list says (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2b): a
 * search result, "Hosts to explore", "Suggested hosts", on the website and in the phone apps. Her rating on a
 * card is among the small words (./small-words.ts). The functions that fill a sentence stand beside the object.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { BOOKING_WORDS } from "./booking-words";
import { sentenceLanguage } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { LENGTH_WORDS, lengthSaid } from "./length-words";
import { moneyText } from "./money";
import { say } from "./say";

export const HOST_CARD_WORDS = {
  /** She can be called right now. */
  availableNow: "Available now",
  /**
   * A price by the quarter hour: "$25.00 per 15 minutes". No card says it any more (plans/194, part 1: a card names
   * a real call, see `cardPrice`); a receipt's "Price" row still does. The amount is written "$25.00" in every language.
   */
  pricePer15: "{price} per 15 minutes",
  /** Only for a host whose price was set to zero before 19 November 2026, when that was still allowed. */
  freeCalls: "Free calls",
  /** The languages she holds calls in: "Languages: English, German". */
  languages: "Languages: {languages}",
  /** Two names in a row: "English, German". With more, `before` is the row so far. */
  list: "{before}, {next}",
} as const;

/** The words a card's price line is written from: the card's own, the booking page's "{price} for {length}", and a length in words. */
export type CardPriceSaid = { card: Pick<typeof HOST_CARD_WORDS, "freeCalls">; book: Pick<typeof BOOKING_WORDS, "price">; lengths: typeof LENGTH_WORDS };

/**
 * Her price as every card says it: her shortest call and what it costs, "$80.00 for 30 minutes" (plans/194, part 1;
 * the founder, 30 December 2026). The same sentence as the price line of the booking page, so it exists once.
 * `call`: which call that is (src/lib/booking/card-call.ts).
 *
 * The length stands INSIDE the sentence, so it is written in the sentence's language: English while the sentence
 * still waits for its translation, never "$80.00 for 30 Minuten" (./day-names.ts, `sentenceLanguage`).
 */
export function cardPrice(said: CardPriceSaid, call: { minutes: number; cents: number }, language: string, currency?: string): string {
  if (call.cents === 0) return said.card.freeCalls;
  const written = sentenceLanguage(said.book.price, BOOKING_WORDS.price, language as Language);
  const length = written === ENGLISH ? lengthSaid(LENGTH_WORDS, call.minutes, ENGLISH) : lengthSaid(said.lengths, call.minutes, written);
  return say(said.book.price, { price: moneyText(call.cents, currency), length }, language);
}

/** Names in a row, as a card says them: "English, German". Also for the row of her languages on a host's own form (plans/171, piece 3d). */
export function cardRow(words: Pick<typeof HOST_CARD_WORDS, "list">, names: readonly string[], language: string): string {
  return names.slice(1).reduce((before, next) => say(words.list, { before, next }, language), names[0] ?? "");
}

/** "Languages: English, German"; `names` as they are shown, at least one. */
export function cardLanguages(words: typeof HOST_CARD_WORDS, names: readonly string[], language: string): string {
  return say(words.languages, { languages: cardRow(words, names, language) }, language);
}
