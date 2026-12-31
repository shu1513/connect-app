/**
 * The sentences of a call's receipt and of the one line about its money, on the page after a call
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2o): what was held, what was charged, what is
 * still to be taken and when, what was given back. The functions that pick and fill them are `receiptWords` and
 * `moneyLine` (src/lib/call-page/results-words.ts); only the server says them, and the phone apps are sent them.
 *
 * A receipt is a record of what was charged: an amount is written "$50.00" in every language, and a moment is a
 * mark ("<when></when>") that the reader's own device writes in its own time zone.
 *
 * Not here, on purpose:
 * - a receipt of member time and everything about a membership (part 4 of that plan);
 * - what only a host reads: her share, the fee rows, her payout (the area "host-receipt",
 *   src/lib/call-page/host-receipt-words.ts; part 3, piece 3k);
 * - what the founder alone reads ("Paid by the customer"), which stays English;
 * - "Payment" (the receipt's heading), "Price" and "$20.00 per 15 minutes": they stand in the areas "call",
 *   "booking" and "host-card", and are read from there.
 *
 * Sentences only, and in this folder importing nothing, like the other words objects.
 */
export const RECEIPT_WORDS = {
  /**
   * The one line about a call's money, over "Details" (plans/153-after-a-call-less-to-read.md). Trouble first: a
   * bank dispute, a review, a payment that did not go through.
   */
  line: {
    disputed: "Payment disputed",
    underReview: "Under review",
    /** For the customer of a call now whose card payment did not go through. */
    youOwe: "You owe {amount}",
    /** The same, as the host reads it. */
    notPaidYet: "Not paid yet",
    pending: "Payment pending",
    /** Everything that was charged was given back. */
    refunded: "Refunded",
    nothingCharged: "Nothing was charged",
  },

  // The heading of a receipt. (The call's own receipt is headed "Payment": the area "call".)
  /** A call now that is paid for afterwards comes in parts, each with a payment of its own. */
  titleFirstPart: "Payment for the first part of the call",
  titleNextPart: "Payment for the next part of the call",
  /** Time added during the call has a receipt of its own. */
  titleMore: "{minutes, plural, one {Payment for # more minute} other {Payment for # more minutes}}",

  // What was held, charged or is waited for, in one sentence. Each as the customer reads it ("You"), and as the host does.
  /** A part of a call now whose card payment did not go through. */
  owedYou: "You owe {amount} for this part of the call: the card payment did not go through. You can pay it on the call's page.",
  owedHost: "The customer's payment of {amount} for this part of the call did not go through. You are paid for it when they pay.",
  partNotChargedYou: "Not charged yet. Your card is charged for the time you were both in this part of the call.",
  partNotChargedHost: "Not charged yet. The customer's card is charged for the time you were both in this part of the call.",
  /** Time added during the call, while the bank is asked. */
  cardCheckedYou: "Your card is being checked.",
  cardCheckedHost: "The customer's card is being checked.",
  confirmYou: "Waiting for you to confirm your card.",
  confirmHost: "Waiting for the customer to confirm their card.",
  heldReview: "{amount} is held. This call's record needs review, so nothing is charged until the review is decided.",
  heldYou: "{amount} is held on your card. The charge is worked out after the call.",
  heldHost: "{amount} is held on the customer's card. The charge is worked out after the call.",
  nothingCall: "Nothing was charged for this call.",
  nothingExtra: "Nothing was charged for this extra time.",
  nothingPart: "Nothing was charged for this part of the call.",
  /** A charge that was lowered says who lowered it, so that it is never mistaken for what the call's record gave. `app`: the site's name. */
  loweredByApp: "Charged {charged} of {record}, lowered by {app}.",
  loweredByHost: "Charged {charged} of {record}, lowered by the host.",
  /** Time added, and a part of a call now, were held; a booked call was booked. */
  chargedOfHeld: "Charged {charged} of the {booked} held.",
  chargedOfBooked: "Charged {charged} of the {booked} booked.",

  // While the money is still to be taken: what the record gives now, and when it is taken. "<b>" stresses the amount;
  // "<when></when>" is the moment.
  toBe: "To be charged: <b>{amount}</b>, on <when></when>. Nothing is taken from the card before then.",
  /** A refund request waits for the host's answer. */
  toBeAsked: "To be charged: <b>{amount}</b>, at the latest on <when></when>, or sooner when the host answers the refund request (the amount can then be lower).",
  toBeDecided: "To be charged: <b>{amount}</b>. The answer to the refund request is being applied.",
  toBeNoDay: "To be charged: <b>{amount}</b>.",
  /** The same four when the record gives nothing to charge. */
  toBeNothing: "To be charged: <b>nothing</b>, on <when></when>. Nothing is taken from the card before then.",
  toBeNothingAsked: "To be charged: <b>nothing</b>, at the latest on <when></when>, or sooner when the host answers the refund request (the amount can then be lower).",
  toBeNothingDecided: "To be charged: <b>nothing</b>. The answer to the refund request is being applied.",
  toBeNothingNoDay: "To be charged: <b>nothing</b>.",
  /** In its place while the record is not final. */
  amountLater: "The amount is shown here a few minutes after the call, once its record is final.",

  // The rows of a payment that was charged: a label, and a figure beside it.
  /** Beside "Price", for a call that started right now and has no length (plans/194, part 6). `perMinute`: "$1.67". */
  priceByMinute: "{perMinute} a minute",
  why: "Why this amount",
  whyLateCancel: "Cancelled after the free period: the booked price",
  whyReview: "Decided after a review",
  /** A call the customer ended, on a payment of time that was added. `why`: the sentence about the whole booked time, which stands in the area "ended". */
  whyForExtra: "{why}, for these extra minutes",
  timeTogether: "Time together",
  hostWaited: "Time the host waited",
  /** The label of what was given back of this payment. */
  refundedLabel: "Refunded",
  total: "Total",

  // Under the rows.
  recordChanged: "The call's record changed after it was charged. The charge was not changed; it has been flagged for a check.",
  bankDispute: "The customer's bank is disputing this charge.",

  // What was given back, one line for each time: the figure, by whom, and where it stands. `app`: the site's name.
  refundByAppSent: "Refund of {amount} by {app}: sent",
  refundByAppFailed: "Refund of {amount} by {app}: did not go through",
  refundByAppProgress: "Refund of {amount} by {app}: in progress",
  refundByHostSent: "Refund of {amount} by the host: sent",
  refundByHostFailed: "Refund of {amount} by the host: did not go through",
  refundByHostProgress: "Refund of {amount} by the host: in progress",

  /**
   * Why nothing was charged, as the step that closed the payment wrote it down. The database keeps the English
   * sentence; the receipt looks it up here and says it in the reader's language, and shows a sentence it does not
   * find as it was stored. Written by src/lib/payments/cancel.ts, hold.ts, jobs.ts, pay-after.ts, actions.ts, take.ts,
   * src/lib/extend/extend.ts and src/app/admin/actions.ts: a test holds each of these to what is written there.
   */
  closed: {
    cancelled: "The call was cancelled.",
    noPayment: "The call ended without a payment.",
    holdRanOut: "The hold ran out before a charge could be made.",
    holdEnded: "The hold ended at Stripe before a charge was made.",
    holdReleased: "The hold was released.",
    noDecision: "No decision was made in time, so the hold was released.",
    notFinal: "The call's record was not final in time, so the hold was released.",
    nothingOwed: "Nothing was owed for this call.",
    nothingOwedPart: "Nothing was owed for this part of the call.",
    moreTimeNotAccepted: "The request for more time was not accepted, so nothing was charged for it.",
    moved: "The call moved to another time.",
    afterReview: "Released after a review. Nothing was charged.",
    // A refund request was answered before the money was taken, by the host or by the app in her place
    // (src/lib/payments/take.ts writes the two down). `{app}`: the app's name.
    answeredByHost: "Nothing is charged: the host answered the refund request.",
    answeredByApp: "Nothing is charged: {app} answered the refund request.",
  },
} as const;

export type ReceiptSentences = typeof RECEIPT_WORDS;
