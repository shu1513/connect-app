/**
 * What a host is told when her bank sends back a payment from her Stripe payout account
 * (plans/79-silent-host-is-sent-her-earnings.md, part 4). A plain file with no database in it.
 */

/**
 * Stripe's codes for why a bank sent a payment back, in plain words. Only the ones that tell the host something
 * she can act on. For any other code no reason is given: the app does not guess one.
 */
const REASONS: Record<string, string> = {
  no_account: "the bank could not find an account with these details",
  account_closed: "the bank account is closed",
  account_frozen: "the bank account is frozen",
  invalid_account_number: "the account number is not valid",
  incorrect_account_holder_name: "the name on the bank account does not match",
};

/** The bank's reason in plain words, or null when Stripe gave none the app knows. */
export const reasonInWords = (failureCode: string | null): string | null => (failureCode && Object.hasOwn(REASONS, failureCode) ? REASONS[failureCode] : null);

/**
 * The message and email. `amount` is as Stripe paid it, in the money of her bank account. A host who can no longer
 * sign in (her account is closed, or she deleted it) is sent to the support address: she has no host page.
 */
export function payoutCameBackWords(facts: { amount: string; failureCode: string | null; cannotSignIn?: boolean; /** From the payout account she had before she moved to another country. */ earlier?: boolean; supportEmail: string }): { subject: string; text: string } {
  const account = facts.earlier ? "the payout account you had before you moved" : "your payout account";
  const form = facts.earlier ? `on your host page, under "Getting paid", press "Update its bank details at Stripe" below your earlier payout account and look at the bank account there` : `on your host page, under "Getting paid", open Stripe's form and look at your bank account`;
  const reason = reasonInWords(facts.failureCode);
  return {
    subject: "A payment to your bank came back",
    text:
      `Stripe paid ${facts.amount} from ${account} to your bank, and your bank sent the payment back.${reason ? ` The reason Stripe gives: ${reason}.` : ""} Nothing is lost: Stripe put the money back into ${facts.earlier ? "that" : "your"} Stripe payout account.\n\n` +
      (facts.cannotSignIn
        ? `Stripe cannot pay your bank until your bank details there are right. Please write to us at ${facts.supportEmail}, and we will help you put them right.`
        : `Stripe cannot pay your bank until your bank details there are right. Please check them: ${form}. Once they are right, Stripe pays the money to your bank on one of its next payout days. You do not need to press "Collect earnings" again. If you cannot open the form, write to us at ${facts.supportEmail}.`),
  };
}
