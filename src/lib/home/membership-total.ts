/**
 * What a month of a membership costs a member, said while the host is still typing its price
 * (plans/123-members-hours-and-month-total.md): "Members pay $160.00 a month. Your regular price
 * for 2 hours is $200.00."
 *
 * It is only shown, never saved: the page after it works the same amount out again on the server
 * and asks her to confirm. It lives in this folder because the phone app's bundler reads only
 * three folders of the website (mobile/metro.config.js), and both the website's form and the
 * app's screen say this line. Plain, with nothing of the server in it.
 */
import { moneyText } from "./money";

/** A price as a person types it in whole cents: "7", "7.5", "7.50"; and "7,50" from a phone that has no dot key. */
export const WHOLE_CENTS = /^\d+([.,]\d{1,2})?$/;

/**
 * The line, or null where there is nothing to say yet: a price that is not an amount in whole
 * cents, or no price at all. `timeWords`: the included time in words ("2 hours"), as the list it
 * was chosen from says it. The second sentence is left out where her regular price is not known,
 * or comes to the same amount.
 */
export function monthTotalWords(input: { typedPrice: string; minutes: number; timeWords: string; regularPricePer15Cents: number | null }): string | null {
  const typed = input.typedPrice.trim();
  if (!WHOLE_CENTS.test(typed) || !Number.isInteger(input.minutes) || input.minutes <= 0) return null;
  const pricePer15Cents = Math.round(Number(typed.replace(",", ".")) * 100);
  if (pricePer15Cents <= 0) return null;
  const month = (pricePer15Cents * input.minutes) / 15;
  const regular = input.regularPricePer15Cents ? (input.regularPricePer15Cents * input.minutes) / 15 : null;
  return `Members pay ${moneyText(month)} a month.${regular !== null && regular !== month ? ` Your regular price for ${input.timeWords} is ${moneyText(regular)}.` : ""}`;
}
