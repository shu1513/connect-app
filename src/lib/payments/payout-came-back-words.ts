/**
 * What a host is told when her bank sends back a payment from her Stripe payout account
 * (plans/79-silent-host-is-sent-her-earnings.md, part 4). A plain file with no database in it.
 *
 * Written for the host who receives it, in her language
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5h): the sentences are the areas
 * "payout-email" and "payout-email-terms" (./payout-email-words.ts).
 */
import type { Inside } from "@/lib/home/day-names";
import { say } from "@/lib/home/say";
import { PAYOUT_EMAIL_IN_ENGLISH, quotedIn, type PayoutEmailSaid } from "./payout-email-in";
import { PAYOUT_EMAIL, PAYOUT_EMAIL_TERMS, type PayoutEmail } from "./payout-email-words";

type Reasons = PayoutEmail["reasons"];

/**
 * Whether the app has plain words for this code of Stripe's for why a bank sent a payment back: only the ones that
 * tell the host something she can act on. For any other code no reason is given: the app does not guess one.
 */
const known = (failureCode: string | null): failureCode is keyof Reasons => failureCode !== null && Object.hasOwn(PAYOUT_EMAIL.reasons, failureCode);

/** The bank's reason in plain English words, or null when Stripe gave none the app knows. The founder's list reads it. */
export const reasonInWords = (failureCode: string | null): string | null => (known(failureCode) ? PAYOUT_EMAIL.reasons[failureCode] : null);

/**
 * The message and email. `amount` is as Stripe paid it, in the money of her bank account. A host who can no longer
 * sign in (her account is closed, or she deleted it) is sent to the support address: she has no host page.
 * `said`: her words (./payout-email-in.ts); English when left out.
 */
export function payoutCameBackWords(
  facts: { amount: string; failureCode: string | null; cannotSignIn?: boolean; /** From the payout account she had before she moved to another country. */ earlier?: boolean; supportEmail: string },
  said: PayoutEmailSaid = PAYOUT_EMAIL_IN_ENGLISH,
): { subject: string; text: string } {
  const { email, terms, language } = said;
  const quoted = (thing: Inside, sentence: string, english: string) => quotedIn(said, thing, sentence, english);
  const { amount, supportEmail } = facts;
  // What came back, with the bank's reason where the app knows it: one whole sentence for each reading.
  const cameBack = (): string => {
    if (!known(facts.failureCode)) return say(facts.earlier ? terms.cameBackEarlier : terms.cameBack, { amount }, language);
    const [sentence, english] = facts.earlier ? [terms.cameBackEarlierWhy, PAYOUT_EMAIL_TERMS.cameBackEarlierWhy] : [terms.cameBackWhy, PAYOUT_EMAIL_TERMS.cameBackWhy];
    return say(sentence, { amount, reason: quoted({ said: email.reasons[facts.failureCode], english: PAYOUT_EMAIL.reasons[facts.failureCode] }, sentence, english) }, language);
  };
  // What she does about it: write to us; or look at the bank account in Stripe's form, by the button of the account it is.
  const toDo = (): string => {
    if (facts.cannotSignIn) return say(terms.writeToUs, { supportEmail }, language);
    if (facts.earlier) {
      const sentence = terms.checkDetailsEarlier;
      const english = PAYOUT_EMAIL_TERMS.checkDetailsEarlier;
      return say(sentence, { gettingPaid: quoted(said.names.gettingPaid, sentence, english), update: quoted(said.names.updateEarlier, sentence, english), button: quoted(said.names.collect, sentence, english), supportEmail }, language);
    }
    return say(terms.checkDetails, { gettingPaid: quoted(said.names.gettingPaid, terms.checkDetails, PAYOUT_EMAIL_TERMS.checkDetails), button: quoted(said.names.collect, terms.checkDetails, PAYOUT_EMAIL_TERMS.checkDetails), supportEmail }, language);
  };
  return { subject: say(email.cameBackSubject, {}, language), text: `${cameBack()}\n\n${toDo()}` };
}
