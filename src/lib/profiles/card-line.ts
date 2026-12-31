/**
 * The price line of a host's card, in the reader's language (plans/194, part 1): "$80.00 for 30 minutes". One
 * place for the website's cards and the phone apps' answers.
 */
import { cardCallOf, type CardHost } from "@/lib/booking/card-call";
import { cardPrice } from "@/lib/home/host-card-words";
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";

export function cardPriceLine(host: CardHost, language: Language): string {
  return cardPrice({ card: words(language, "host-card"), book: words(language, "booking"), lengths: words(language, "lengths") }, cardCallOf(host), language, host.priceCurrency);
}
