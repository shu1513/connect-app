/**
 * What only a HOST reads of her money on the page after a call
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3k; the area "host-receipt"): what she earned, in
 * the one line about the call's money, and under "Details" the rows of each receipt that a customer never sees:
 * the fee in its two parts and in total, her share, and where her payout stands. The functions that pick and fill
 * them are `receiptWords` and `moneyLine` (./results-words.ts); only the server says them, and the phone apps are
 * sent them.
 *
 * As in a receipt's other sentences (src/lib/home/receipt-words.ts): an amount is written "$38.04" in every
 * language, a moment is a mark ("<when></when>") that the reader's own device writes in its own time zone, and a
 * percentage is a number in a blank, with the sign in the sentence.
 *
 * Not here, on purpose:
 * - "Host's share", and the payout row's words about "the host's answer": only the founder reads them, in English;
 * - everything about a member's month ("Part of the member's month", a payout held back while a month is
 *   disputed): part 4 of the plan.
 *
 * Sentences only. Imports nothing.
 */
export const HOST_RECEIPT_WORDS = {
  // The one line about the call's money, over "Details".
  earned: "You earned {amount}",
  /** The same while another payment of the call is still to be charged. */
  earnedMore: "You earned {amount} · More pending",
  /** Something was paid and is still paid, and none of it is hers: the fee was as much as the payment. */
  noEarnings: "No earnings after fees",

  // The rows of a receipt: a label, and a figure beside it. Each fee row says what the fee is for (the founder, 21 December 2026).
  feeStripe: "Stripe's payment processing fee",
  /**
   * The same for a card that is not from her home, which costs more: said in the label, with the payment's own
   * rate. `percent`: "1.5". `country`: her home, "Australia".
   */
  feeStripeOutside: "Stripe's payment processing fee (includes {percent}% for a card from outside {country})",
  /** The same for a host paid through the site's own account, whose home for cards is the United States. */
  feeStripeOutsideUs: "Stripe's payment processing fee (includes {percent}% for a card from outside the US)",
  /** The same where a card from the European Economic Area has a smaller extra rate of its own (Gibraltar). */
  feeStripeEea: "Stripe's payment processing fee (includes {percent}% for a card from the European Economic Area)",
  /** The same for a host in the Area, where every card of the Area is a card from home (plans/189): a UK card, and a card from anywhere else. */
  feeStripeUk: "Stripe's payment processing fee (includes {percent}% for a card from the United Kingdom)",
  feeStripeOutsideEea: "Stripe's payment processing fee (includes {percent}% for a card from outside the European Economic Area)",
  /** `app`: the site's name. */
  feeHosting: "{app}'s fee for hosting",
  feeTotal: "The fee in total",
  myShare: "My share",
  payout: "Payout",
  /**
   * A fee with the rate it was worked out at, as she was told it before the call: "$3.20 (2.9% plus 30 cents)" (the
   * founder, 30 December 2026: "3.2% of the payment" read as if the rate had gone up). `cents`: the fixed amount of a
   * payment in US or Australian dollars; `fixed`: the same written out in any other money, "€0.25". A rate with no
   * fixed amount is said with `part`.
   */
  rateCents: "{amount} ({percent}% plus {cents, plural, one {# cent} other {# cents}})",
  rateAmount: "{amount} ({percent}% plus {fixed})",
  /** A figure with what part of the payment it is: "$1.16 (2.9% of the payment)". Stripe's row after a part refund, when the fee is no longer the rate of what is paid. */
  partOfPayment: "{amount} ({percent}% of the payment)",
  /** The same, shorter, on the rows after the first: "$38.04 (95.1%)". */
  part: "{amount} ({percent}%)",

  // Where her payout of this payment stands.
  payoutSent: "Sent {amount}",
  /** `charge`: the payout fee that was taken off, "$0.25". */
  payoutSentAfterCharge: "Sent {amount} after a {charge} payout fee",
  payoutNothing: "Nothing to pay out",
  /** A refund request on the call still waits for her answer: nothing of the call can be collected until then. */
  payoutWaitsAnswer: "Not collected yet. It waits for your answer to the refund request.",
  payoutReadyFrom: "Not collected yet. Ready to collect from <when></when>",
  payoutNotScheduled: "Not scheduled yet",
} as const;

export type HostReceiptWords = typeof HOST_RECEIPT_WORDS;
