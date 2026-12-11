/**
 * The words of the email a host gets when her price came down because the founder lowered her
 * top price (plans/48). Kept apart from the sending (see emails.ts) so they can be read and
 * tested on their own.
 */
import { SUPPORT_EMAIL } from "@/lib/terms";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";

const dollars = moneyText;

export function topPriceEmail(host: { name: string }, change: { topPricePer15Cents: number; priceWas: number }, url: string): { subject: string; text: string } {
  const top = dollars(change.topPricePer15Cents);
  return {
    subject: `Your price on ${APP_NAME} is now ${top} per 15 minutes`,
    text: [
      `Hi ${host.name},`,
      "",
      `The highest price your ${APP_NAME} page can charge has changed: it is now ${top} per 15 minutes.`,
      "",
      `Your price was ${dollars(change.priceWas)} per 15 minutes, which is more than that, so we have set it to ${top}. New requests are at the new price. Requests and calls already made keep the price they were made at.`,
      "",
      `You can change your price on your Hosting page. The highest it can be is ${top} per 15 minutes:`,
      `${url}/host`,
      "",
      `If you have a question about this, write to ${SUPPORT_EMAIL}. A person reads it.`,
      "",
      `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`,
    ].join("\n"),
  };
}
