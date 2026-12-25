/**
 * What the card form of a membership's month says, in the reader's language
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4b2). The form is drawn in the browser
 * (./card-form.tsx), so the page that shows it hands it its sentences: the form's own (the area
 * "membership-web"), and four that stand in other areas already.
 *
 * For the server only: it reads the translation files.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { CardFormSaid, PaymentCheckSaid } from "./card-form";

export function cardFormSaid(language: Language): CardFormSaid {
  const web = words(language, "membership-web");
  return { oneMoment: words(language, "app").oneMoment, notConfirmed: words(language, "call").owedNotConfirmedWeb, bankDidNotApprove: web.bankDidNotApprove, cardNotUsed: web.cardNotUsed, bankWantsApproval: web.bankWantsApproval, toMyBank: web.toMyBank };
}

export function paymentCheckSaid(language: Language): PaymentCheckSaid {
  return { checking: words(language, "home").checking, checkAgain: words(language, "call").payCheckAgain };
}
