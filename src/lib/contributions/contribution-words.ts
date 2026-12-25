/**
 * A contribution to a host's project, as its contributor reads it on the website
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4k): the page before paying, the
 * contribution's own page with its card step, its payments and "Stop contributing", the card form, and what the
 * page's buttons answer with. A tip after a call lives on the same page (it is kept as a contribution of the
 * kind "tip"), so the sentences about a payment are said of a tip's payment too.
 *
 * **Only the website says these.** The phone stores do not allow a contribution in the apps, so this file lives
 * beside the contribution's rules and not in src/lib/home (the folder the apps' bundler reads), its area,
 * "contribution", is not one the apps carry, and no file of the door for the phone apps reads it
 * (./contribution-words.test.ts holds all three).
 *
 * What a person agrees to, and what they are told about their money, is an area of its own
 * (./contribution-terms-words.ts), and so is what the server refuses with (./contribution-refusals.ts). What only
 * a tip's pages say is in ./tip-page-words.ts.
 *
 * Read from another area, because a sentence stands once: "← My account" (the area "cards"), "Waiting for my
 * card." (the area "account-web"), "One moment…" (the area "app"), "Checking…" (the area "home"), "Check again"
 * and "The payment could not be confirmed yet. Please reload the page in a moment." (the area "call"), a payment
 * that needs a look, that was taken, of which something was paid back or is on its way back, and the row of two
 * sentences in one paragraph (the area "tip"), "Continue to the card step", "Pay now" and "The next step asks for
 * your card." (the area "membership"), and the four sentences of the card form (the area "membership-web"): a
 * membership's card step said them first, and a contribution's is the same step.
 *
 * What goes into a blank: a host's name, a project's name, the app's name, an amount of money ("$5.00"), a
 * month's number. "<when></when>": a moment the reader's own browser writes in its own time zone. "<page>…</page>":
 * the words that lead back to the page an amount is chosen on.
 *
 * Sentences only. The functions that pick and fill one are in ./contribution-page.ts.
 */
export const CONTRIBUTION_WORDS = {
  // ---- The page before paying.
  /** The name of the page in the browser's tab. */
  newTitle: "Contribute",
  /** The way back to the project's diary. */
  backToProject: "← {project}",
  contributeTo: "Contribute to {project}",
  projectBy: "A project by {host}.",
  /** In place of a refusal, when no amount came with the address. A tip's page says it too. */
  pickAmount: "Please pick or type an amount.",
  /** `problem`: why the amount cannot be used, a sentence of its own. */
  chooseOnProject: "{problem} <page>Choose an amount on the project's page.</page>",

  // ---- A contribution's own page.
  /** The name of the page in the browser's tab, for a tip too. */
  pageTitle: "My contribution",
  heading: "My contribution to {project}",
  /** In the heading's blank, for a contribution whose project cannot be read. */
  theProject: "the project",
  /** Where a contribution that has ended stands; why it ended follows, in the same paragraph. */
  endedMonthly: "This monthly contribution has ended.",
  complete: "This contribution is complete.",
  ended: "This contribution has ended.",
  /** After the reason a monthly contribution ended. */
  noFurtherMonth: "No further month is held or taken.",

  // Why a contribution or a tip ended, by the word the database keeps for it. It says why, and nothing about money.
  why: {
    paid: "It was paid.",
    stopped: "You stopped it.",
    cancelled: "You cancelled it.",
    cardStep: "The card step was not finished in time.",
    projectEnded: "The project has ended.",
    hostLetGo: "The host let the payment go.",
    switchOff: "It could not be taken while this was paused.",
    accountPaused: "It could not be taken while one of the two accounts was paused.",
    /** `app`: the app's name. */
    savedCard: "The card is one that is saved for something else on {app}, so it was not used. Please type a card for it.",
    givenUp: "No payment could be put in place for 7 days.",
    neverAgain: "Your bank told us not to try your card again.",
    cardGone: "The card saved for it is no longer there.",
    dispute: "Your bank disputed one of its charges.",
    holdLost: "Your bank let the hold go by itself.",
    notInTime: "The payment could not be taken in time.",
    /** Any other way it ended. */
    other: "It can no longer go on.",
  },

  // ---- The payment that waits for the person's card.
  cardStep: "The card step",
  bankConfirmMonth: "Your bank wants you to confirm this month's payment",
  monthFailed: "This month's payment did not go through",
  monthPayment: "This month's payment",
  /** The time to pay is over, and what became of the payment is not known yet. */
  payOver: "The time to pay is over. We are checking with the bank what became of your payment. If your card was held in time, this page shows it in a moment. If not, nothing is charged.",
  /** The card form's button. */
  hold: "Hold {amount}",
  notReached: "We could not reach the payment service just now, so the card form cannot be shown. Please reload this page in a moment.",
  cancelNothing: "Cancel, nothing is charged",
  skipMonth: "Skip this month",

  // ---- The list of its payments.
  payments: "Its payments",
  payment: "Its payment",
  /** One payment of a monthly contribution: its amount and which month it is. */
  monthLine: "{amount}, month {number}",
  held: "Held on your card. The money is taken on <when></when>. Until then you can cancel this payment, and nothing is charged.",
  failed: "This payment did not go through. Nothing has been charged. You can pay above.",
  confirm: "Your bank wants you to confirm this payment. Nothing has been charged. You can do that above.",
  cancelling: "We are cancelling this payment. This page says so once that is done.",
  /** Cancelled after a hold had been in place. */
  cancelledHeld: "Cancelled. The hold was let go, and nothing was charged.",
  cancelled: "Cancelled. Nothing was charged.",

  // ---- "Stop contributing": the heading and the button.
  stop: "Stop contributing",

  // ---- What the page's buttons answer with.
  nothingToPay: "There is nothing to pay at the moment. This page shows how your contribution stands.",
  cancellingNotice: "We are cancelling this payment. This page says so once it is done; only then is it certain that nothing was charged.",
  tickToStop: "Tick the box to stop contributing. Nothing was changed.",
  stopped: "Your contribution has stopped. No further month is held or taken.",
  /** Anything that went wrong and is no refusal. A tip's buttons say it too. */
  wentWrong: "Something went wrong. Please look at this page again to see how things stand, and try again.",
} as const;
export type ContributionWords = typeof CONTRIBUTION_WORDS;
