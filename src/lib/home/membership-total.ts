/**
 * What a month of a membership costs a member, said while the host is still typing its price
 * (plans/123-members-hours-and-month-total.md): "Members pay $160.00 a month and get 2 hours of talk time with me.
 * Your regular price for 2 hours is $200.00." The price she types is per hour (plans/194, part 4). What they GET
 * stands in the line since 31 December 2026 (the founder: a host who has never offered a membership reads here what
 * one is).
 *
 * It is only shown, never saved: the page after it works the same amount out again on the server
 * and asks her to confirm. It lives in this folder because the phone app's bundler reads only
 * three folders of the website (mobile/metro.config.js), and both the website's form and the
 * app's screen say this line. Plain, with nothing of the server in it.
 *
 * Its two sentences are the area "membership-total" (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4b2), each written whole. Whoever draws the line hands in the sentences as said to the reader; without
 * them it is English.
 */
import { sentenceLanguage } from "./day-names";
import { quarterOf } from "./hourly-price";
import { ENGLISH, type Language } from "./languages";
import { LENGTH_WORDS, lengthSaid } from "./length-words";
import { moneyText } from "./money";
import { say } from "./say";

/** Sentences only. `{amount}`: what a month costs a member; `{time}`: the included time in words, "2 hours"; `{regular}`: what that time costs at her regular price. */
export const MEMBERSHIP_TOTAL_WORDS = {
  membersPay: "Members pay {amount} a month and get {time} of talk time with me.",
  /** The same where her regular price is known and comes to another amount. */
  membersPayRegular: "Members pay {amount} a month and get {time} of talk time with me. Your regular price for {time} is {regular}.",
} as const;

/** The two sentences as said to a reader: the area's entries in that reader's language. */
export type MonthTotalWords = { readonly [Name in keyof typeof MEMBERSHIP_TOTAL_WORDS]: string };

/** A price as a person types it in whole cents: "7", "7.5", "7.50"; and "7,50" from a phone that has no dot key. */
export const WHOLE_CENTS = /^\d+([.,]\d{1,2})?$/;

/**
 * The line, or null where there is nothing to say yet: a price that is not an amount in whole
 * cents, or no price at all. `timeWords`: the included time in words ("2 hours"), as the list it
 * was chosen from says it. The second sentence is left out where her regular price is not known,
 * or comes to the same amount. `said`: the area's sentences as said to the reader, and `language` the reader's
 * language; English without. `currency`: the money of her price (plans/182-a-hosts-own-currency.md, part 7); US
 * dollars when it is not said.
 *
 * The time stands INSIDE each sentence, so it follows that sentence: where the sentence still waits for its
 * translation, the time is written in English too ("2 hours", from the minutes), whatever the list says, so that
 * nobody reads "Your regular price for 1 Stunde is $40.00."
 */
export function monthTotalWords(input: { typedPrice: string; minutes: number; timeWords: string; regularPricePer15Cents: number | null; currency?: string }, said: MonthTotalWords = MEMBERSHIP_TOTAL_WORDS, language: Language = ENGLISH): string | null {
  const typed = input.typedPrice.trim();
  if (!WHOLE_CENTS.test(typed) || !Number.isInteger(input.minutes) || input.minutes <= 0) return null;
  // What she types is her member price per hour (plans/194, part 4); a quarter of it, to the nearest cent, is the price that is stored and counted with.
  const pricePer15Cents = quarterOf(Math.round(Number(typed.replace(",", ".")) * 100));
  if (pricePer15Cents <= 0) return null;
  const month = (pricePer15Cents * input.minutes) / 15;
  const regular = input.regularPricePer15Cents ? (input.regularPricePer15Cents * input.minutes) / 15 : null;
  const name = regular === null || regular === month ? "membersPay" : "membersPayRegular";
  const time = sentenceLanguage(said[name], MEMBERSHIP_TOTAL_WORDS[name], language) === language ? input.timeWords : lengthSaid(LENGTH_WORDS, input.minutes, ENGLISH);
  if (regular === null || regular === month) return say(said.membersPay, { amount: moneyText(month, input.currency), time }, language);
  return say(said.membersPayRegular, { amount: moneyText(month, input.currency), time, regular: moneyText(regular, input.currency) }, language);
}
