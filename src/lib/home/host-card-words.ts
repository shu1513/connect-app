/**
 * What a host's card in a list says (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2b): a
 * search result, "Hosts to explore", "Suggested hosts", on the website and in the phone apps. Her rating on a
 * card is among the small words (./small-words.ts). The functions that fill a sentence stand beside the object.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { moneyText } from "./money";
import { say } from "./say";

export const HOST_CARD_WORDS = {
  /** She can be called right now. */
  availableNow: "Available now",
  /** Her price: "$25.00 per 15 minutes". The amount is written "$25.00" in every language. */
  pricePer15: "{price} per 15 minutes",
  /** Only for a host whose price was set to zero before 19 November 2026, when that was still allowed. */
  freeCalls: "Free calls",
  /** The languages she holds calls in: "Languages: English, German". */
  languages: "Languages: {languages}",
  /** Two names in a row: "English, German". With more, `before` is the row so far. */
  list: "{before}, {next}",
} as const;

/** Her price as every card says it: "$25.00 per 15 minutes". */
export function cardPrice(words: typeof HOST_CARD_WORDS, pricePer15Cents: number, language: string, currency?: string): string {
  return pricePer15Cents === 0 ? words.freeCalls : say(words.pricePer15, { price: moneyText(pricePer15Cents, currency) }, language);
}

/** Names in a row, as a card says them: "English, German". Also for the row of her languages on a host's own form (plans/171, piece 3d). */
export function cardRow(words: Pick<typeof HOST_CARD_WORDS, "list">, names: readonly string[], language: string): string {
  return names.slice(1).reduce((before, next) => say(words.list, { before, next }, language), names[0] ?? "");
}

/** "Languages: English, German"; `names` as they are shown, at least one. */
export function cardLanguages(words: typeof HOST_CARD_WORDS, names: readonly string[], language: string): string {
  return say(words.languages, { languages: cardRow(words, names, language) }, language);
}
