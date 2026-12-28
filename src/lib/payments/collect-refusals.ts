/**
 * What a press of "Collect earnings" is refused with before anything is accepted (the area "earnings-refusals",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3i). Each is thrown as a `MoneyError` made from its
 * entry here, so that whoever catches it can say it in the reader's language (`refusalSaid`), and can tell WHICH
 * refusal it caught by its sentence, never by its English text (`isRefusal`, `isRefusalOf`; part 3, rule 2).
 *
 * Not here, on purpose: what only the founder or the helper reads ("None of the earnings that are ready has waited
 * 75 days.", "This host's account is open, …"), which stays English in ./collect.ts.
 *
 * Sentences only, and no imports. Only the server says them.
 */
export const EARNINGS_REFUSALS = {
  // The cases a host can wait out or do something about.
  payout: "The payout account at Stripe is not ready yet, so nothing can be collected.",
  nothing: "Nothing is ready to collect right now.",
  tooLittle: "What is ready is not more than the 25-cent collection charge, so there is nothing to collect yet.",
  /** The same for earnings in a host's own money (plans/182, decision 9), where the charge grows with the amount: it names no amount. */
  tooLittleForCharge: "What is ready is not more than the collection charge, so there is nothing to collect yet.",
  /** For payments in another money than US dollars (plans/182, decision 9): the amounts are others than the page showed, and she confirms exact amounts. */
  changed: "What is ready has changed since this page was opened. Please look at the new amounts and press again.",
  // Only for a host who is paid in the host's own name (plans/78, piece 2d): the money is in her own Stripe account.
  notAvailable: "Stripe has not made all of this money available yet. Please try again in a few hours.",
  belowBankMinimum: "What is ready is less than the smallest amount Stripe pays to a bank in your country, so there is nothing to collect yet.",
  notSettled: "A payment or a refund is still being written down. Please try again in a few minutes.",
  /** For every host: a collection of hers has no answer from Stripe yet, so the next one waits (collect.ts, "one collection at a time"). */
  earlierUnfinished: "Your last collection is still being finished. Please try again later.",

  /**
   * For a press that cannot be taken at this moment, whatever the reason inside: it never says what the reason is
   * about. Thrown when her earnings kept changing under the press; and the one sentence the apps are told in place
   * of every refusal that is not one of the nine above.
   */
  notNow: "Collecting is not possible right now. Please try again in a few minutes.",
  /** A message from Stripe about a bank dispute waits to be read. It can be about anyone's payment, so the apps are told the sentence above. */
  disputeWaiting: "Stripe has told us about a disputed charge and we are still checking which one. Please try again in a few minutes.",
  /** A collection's number that is not one, or that is another host's. */
  notValid: "This request is not valid. Reload the page and try again.",
  // A press of hers that arrives late, after her account was closed or deleted (plans/171, piece 4h). The apps are told the sentence `notNow`.
  closedAccount: "This account is closed. The founder's final collection is for it.",
  /** `{app}`: the app's name. */
  deletedAccount: "This account was deleted by its owner. What is left is sent by {app} by itself.",
} as const;

/**
 * The nine refusals a host can wait out or do something about. The collection itself refuses with these; the
 * website shows every refusal as it is, and these are the only ones the apps are told as they are.
 */
export const COLLECT_REFUSALS = {
  payout: EARNINGS_REFUSALS.payout,
  nothing: EARNINGS_REFUSALS.nothing,
  tooLittle: EARNINGS_REFUSALS.tooLittle,
  tooLittleForCharge: EARNINGS_REFUSALS.tooLittleForCharge,
  changed: EARNINGS_REFUSALS.changed,
  notAvailable: EARNINGS_REFUSALS.notAvailable,
  belowBankMinimum: EARNINGS_REFUSALS.belowBankMinimum,
  notSettled: EARNINGS_REFUSALS.notSettled,
  earlierUnfinished: EARNINGS_REFUSALS.earlierUnfinished,
} as const;
