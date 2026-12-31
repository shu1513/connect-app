/**
 * The words of the email a host gets when her price came down because the founder lowered her
 * top price (plans/48). Kept apart from the sending (see emails.ts) so they can be read and
 * tested on their own.
 *
 * Written for the host who receives it, never in the founder's language
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5h): the sentences are the areas
 * "payout-email" and "payout-email-terms" (src/lib/payments/payout-email-words.ts), and `said` is her words of them
 * (src/lib/payments/payout-email-in.ts); English when left out. The amounts are written as they always were.
 */
import { SUPPORT_EMAIL } from "@/lib/terms";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { hourOf } from "@/lib/home/hourly-price";
import { say } from "@/lib/home/say";
import { PAYOUT_EMAIL_IN_ENGLISH, type PayoutEmailSaid } from "@/lib/payments/payout-email-in";

export function topPriceEmail(host: { name: string }, change: { topPricePer15Cents: number; priceWas: number; /** The money of her price (plans/182); US dollars when not given. */ currency?: string }, url: string, said: PayoutEmailSaid = PAYOUT_EMAIL_IN_ENGLISH): { subject: string; text: string } {
  const { email, terms, language } = said;
  // (Said per hour, as she types and reads her price: plans/194, part 2. What is stored is the price for 15 minutes.)
  const dollars = (per15Cents: number) => moneyText(hourOf(per15Cents), change.currency);
  const top = dollars(change.topPricePer15Cents);
  return {
    subject: say(terms.topPriceSubject, { app: APP_NAME, top }, language),
    text: [
      said.frame.hi(host.name),
      "",
      say(terms.topPriceChanged, { app: APP_NAME, top }, language),
      "",
      say(terms.topPriceWas, { was: dollars(change.priceWas), top }, language),
      "",
      say(terms.topPriceChange, { top }, language),
      `${url}/host`,
      "",
      say(email.topPriceQuestion, { supportEmail: SUPPORT_EMAIL }, language),
      "",
      said.frame.footer(),
    ].join("\n"),
  };
}
