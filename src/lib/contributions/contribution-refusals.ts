/**
 * What the server refuses a contribution's steps with, as sentences of an area: "contribution-refusals"
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4k): an amount that cannot be read
 * (./rules.ts), starting a contribution (./start.ts) and a tip (./tip-start.ts), stopping one and letting a
 * payment go (./monthly.ts), and a refund by the host (./refund.ts).
 *
 * Each is thrown as a `ContributionError` made from its entry here and the values of its blanks, so that the page
 * that catches it says it in the reader's language (`refusalSaid`, src/words/said.ts). An area of its own: only
 * areas whose names end in "-refusals" are looked in for a refusal's sentence.
 *
 * **Only the website says these.** The phone stores allow no contribution and no tip in the apps: this file lives
 * beside the contribution's rules, out of the reach of the apps' bundler, and no file of the door for the phone
 * apps reads it (./contribution-words.test.ts holds both).
 *
 * Not here, because a sentence stands once:
 *  - what a tip's amount and a call that cannot be tipped are refused with (the area "tip-refusals");
 *  - what a customer with a bank dispute is told (the area "booking-refusals", `stoppedSentence`).
 * And not what only the founder or the helper reads (a `MoneyError` of a payment or a card, the founder's own
 * steps in ./founder.ts, "Please give a reason. It is kept."): that stays a plain English text where it is thrown.
 *
 * An amount in a blank is written as money always is ("$5", "$100,000", "$12.50"): money reads the same in every
 * language.
 *
 *  - "Payment not found." (the area "refund-refusals", `PAYMENT_NOT_FOUND` below).
 *
 * Sentences only.
 */
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";

/**
 * "Payment not found.": someone else's payment and one that does not exist look the same. The sentence stands once,
 * in the area "refund-refusals" (a call's refund says it too): a refusal's sentence is looked up by its words, so
 * it must not stand in two "-refusals" areas.
 */
export const PAYMENT_NOT_FOUND = REFUND_REFUSALS.paymentNotFound;

export const CONTRIBUTION_REFUSALS = {
  // ---- An amount typed in dollars (./rules.ts).
  /** `amount`: "$5". */
  smallest: "The smallest contribution is {amount}.",
  /** `amount`: "$100,000". */
  largest: "The largest contribution is {amount}.",
  /** A sum that is no contribution's amount: a refund typed by a host. */
  tooLarge: "That amount is too large.",
  typeAmount: "Please type an amount in dollars, like 25 or 25.50.",
  /** A host's boxes for the amounts she suggests. `most`: 3. */
  suggestUpTo: "You can suggest up to {most, plural, one {# amount} other {# amounts}}.",

  // ---- Starting a contribution (./start.ts).
  /** Said for everything on the host's side that stands in the way, and for a block: from here they all look the same. */
  notTaking: "This project is not taking contributions at the moment.",
  /** The request's own id is no id, or belongs to something else. Starting a tip says it too. */
  openAgain: "Please open the page again. Nothing was started.",
  /** The page showed an older version of the sentences a person agrees to. */
  wordingChanged: "The wording of this page has changed since you opened it. Please read it again before you contribute.",
  projectEnded: "This project has ended and takes no contributions.",
  ownProject: "This is your own project.",
  accountNotFound: "Account not found.",
  paused: "Your account is paused, so you cannot contribute at the moment.",
  tickToAgree: "Please tick the box to agree before you contribute every month.",
  noMonthly: "This project does not take monthly contributions at the moment.",
  onlyMonthly: "This project only takes monthly contributions at the moment.",
  alreadyMonthly: 'You already contribute to this project every month. You find it on "My account", under "Projects I support".',

  // ---- Starting a tip (./tip-start.ts). They say "tip", as they did before this file was made.
  tipShareChanged: "What the host receives of this tip has changed since you opened this page. Please read it again before you give a tip.",
  tipWordingChanged: "The wording of this page has changed since you opened it. Please read it again before you give a tip.",

  // ---- Stopping a contribution, and letting one payment go (./monthly.ts).
  /** Someone else's and one that does not exist look the same. */
  contributionNotFound: "Contribution not found.",
  onlyMonthlyStops: "Only a monthly contribution can be stopped. A single payment can be cancelled while it is held.",
  alreadyTaken: "This payment's money has already been taken. Giving it back is a refund.",
  alreadyCancelled: "This payment was already cancelled.",
  nothingHeld: "Nothing is held for this payment at the moment.",

  // ---- A refund by the host (./refund.ts, and the forms that send one).
  /** The form's own id is no id. */
  openAgainRefund: "Please open the page again. Nothing was refunded.",
  giveAmount: "Please give an amount to refund.",
  notTaken: "This payment's money has not been taken, so there is nothing to refund.",
  disputed: "This charge is disputed at the contributor's bank, so nothing can be refunded from it now.",
  paidBackInFull: "This payment is already being paid back in full.",
  shareBeingSent: "This share is being sent to the host right now. Please try again in a few minutes.",
  /** A host who has collected her share. It says "contribution" of a tip too, as it always did. `app`: the app's name. */
  collected: "This contribution has already been collected, so only {app} can refund it now. If {app} does, you owe your share of it back.",
  /** `amount`: what is left, "$12.50". */
  onlyLeft: "Only {amount} of this payment can still be refunded.",
  allRefunded: "All of this payment has been refunded already.",
  /** A refund of this payment has failed for good before. `app`: the app's name. */
  noMoreRefunds: "A refund of this payment failed before, and Stripe takes no other refund of such a payment. Nothing was refunded now. {app} pays back what is owed another way.",
} as const;
export type ContributionRefusals = typeof CONTRIBUTION_REFUSALS;
