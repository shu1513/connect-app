/**
 * The words of a call's receipt and of the one line about its money in one reader's language, as `receiptWords`
 * and `moneyLine` in ./results-words.ts take them (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2o): the receipt's own sentences, what only a host reads of her money (the area "host-receipt"; part 3,
 * piece 3k), the three it reads from where they already stand ("Payment", "Price", "$20.00 per 15 minutes"), and
 * the receipt of member time (the area "member-receipt"; part 4, piece 4c).
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which
 * ./results-words.ts never does: that one is plain, and says English when it is handed nothing.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { words } from "@/words/areas";
import type { ReceiptSaid } from "./results-words";

export function receiptSaid(language: Language): ReceiptSaid {
  return { standIn: words(language, "report-terms").standIn, receipt: words(language, "receipt"), host: words(language, "host-receipt"), title: words(language, "call").headPayment, price: words(language, "booking").priceLabel, per15: words(language, "host-card").pricePer15, priceFor: { card: words(language, "host-card"), book: words(language, "booking"), lengths: words(language, "lengths") }, ended: words(language, "ended"), member: memberTimeSaid(language), language };
}
