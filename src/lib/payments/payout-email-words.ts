/**
 * The emails about money that goes to a host, in sentences
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5h): earnings the app sent her without being
 * asked, earnings that could not be sent, the reminder that earnings wait, a payment her bank sent back, "You can
 * now receive payments", and her price that came down with her top price. Two areas:
 *
 * - "payout-email" (`PAYOUT_EMAIL`): the subjects, and the sentences that state no rule.
 * - "payout-email-terms" (`PAYOUT_EMAIL_TERMS`): what tells her when and how her earnings are paid, what was
 *   sent and what was taken, what waits and why, when the app tries again, what she must do at Stripe, and what
 *   her price is now. She relies on these, so they are an area of their own that a round of translating can
 *   leave out until a lawyer has read them (part 5, rule 8).
 *
 * Every email here is written for the host who RECEIVES it, in her language, by the always-on helper or in the
 * founder's own step: never in the language of whoever pressed. Only the server says these areas; the phone apps
 * carry neither.
 *
 * Not here, because each stands in another area already (a sentence stands once):
 * - "Nothing is confirmed as sent yet." and "Nothing was sent, and no payout fee was taken.": her
 *   earnings box says the same of her last collection (the area "earnings-terms", ./earnings-box-words.ts);
 * - the names put into a blank: the button "Collect earnings" ("earnings-terms"), the row "Earnings" of her
 *   Hosting page, in two blanks (`{earnings}`, `{gettingPaid}`: "hosting"), the button "Update its bank details at Stripe" ("payouts");
 * - "Hi Sam," and the last lines of an email: the area "email-frame" (src/lib/email-frame-words.ts).
 *
 * What goes into a blank: an amount as it is written everywhere ("$79.75", "A$84.93", "US$0.25"); `{app}`, the
 * app's name; `{supportEmail}`, the address to write to. Stripe's own names ("Stripe payout account") and the
 * Host Agreement's section stay as they are written.
 *
 * Sentences only, and no imports. The functions that pick and fill them are in ./uncollected-words.ts,
 * ./earnings-words.ts, ./payout-came-back-words.ts, ./payouts-ready-rules.ts and
 * src/lib/profiles/top-price-email.ts; ./payout-email-in.ts hands them one receiver's words.
 */
export const PAYOUT_EMAIL = {
  // Earnings the app sent without being asked (./uncollected-words.ts). One of the three is the subject.
  /** `{amount}`: what Stripe confirmed as sent. */
  sentSubject: "We sent you your earnings: {amount}",
  /** Nothing is confirmed yet, and something is still being checked. */
  sendingSubject: "We are sending you your earnings",
  /** Nothing was sent. */
  triedSubject: "We tried to send you your earnings",
  /** The first line for a host who deleted her account: she can no longer sign in, and is sent to no page. */
  deletedOpening: "You deleted your {app} account. This is about earnings you had not collected.",
  /** `{earnings}`: the part "Earnings" of her Hosting page, as that page names it. */
  lookAtEarnings: '"{earnings}" on your Hosting page shows what is yours to collect now.',

  // A silent host's earnings could not be sent, because her payout account is not ready. One of the two reasons is said.
  couldNotSendSubject: "We could not send you your earnings",
  /** The subject of the one message about a weekly payment that could not be sent (plans/209, decision 5). */
  weeklyCouldNotSendSubject: "We could not send your weekly payment",
  noAccount: "You have not set up a payout account yet.",
  accountNotReady: "Your payout account at Stripe, the company that pays your bank, is not ready.",

  // The reminder to a host who has earnings ready and has not used her account for 30 days, and once more after 60.
  waitingSubject: "You have {amount} waiting at {app}",
  /** Over the link to her Hosting page. */
  waiting: "You have {amount} waiting at {app}. Sign in to collect it:",

  // Her bank sent a payment back: the subject of both such emails, and the bank's reason as Stripe names it.
  cameBackSubject: "A payment to your bank came back",
  /**
   * Stripe's codes for why a bank sent a payment back, in plain words: each stands after "The reason Stripe
   * gives:" in the sentences of the other area. Only the ones that tell her something she can act on.
   */
  reasons: {
    no_account: "the bank could not find an account with these details",
    account_closed: "the bank account is closed",
    account_frozen: "the bank account is frozen",
    invalid_account_number: "the account number is not valid",
    incorrect_account_holder_name: "the name on the bank account does not match",
  },

  // Stripe approved her payout account, and the helper was the first to learn it (plans/175). The founder's sentence,
  // and nothing else: her hours are live before Stripe approves her (plans/176), so the email no longer speaks of them.
  readySubject: "You can now receive payments",
  /** Over the link: to her requests when one waits for her, to her Hosting page otherwise. */
  ready: "You can now receive payments.",

  // Her price came down because the founder lowered her top price (plans/48).
  topPriceQuestion: "If you have a question about this, write to {supportEmail}. A person reads it.",
} as const;
export type PayoutEmail = typeof PAYOUT_EMAIL;

export const PAYOUT_EMAIL_TERMS = {
  // Earnings the app sent without being asked. Why it did: one of the two openings (a host who deleted her
  // account has the opening of the other area).
  /** She has given no sign of life for 90 days (plans/79). */
  silentOpening:
    "You have not used your {app} account for 90 days. When that happens, we send the earnings that are ready to your payout account ourselves, less the usual payout fee of 25 cents (the Host Agreement, section 7.7).",
  /** Money had waited in her own Stripe account (plans/78, piece 2e). `{days}`: how long, 75 today. */
  waitedOpening:
    "Some of your earnings had waited in your Stripe account for {days, plural, one {# day} other {# days}}. Stripe does not keep money there for more than 90 days. When that happens, we have the earnings that are ready paid to your bank ourselves, less the usual payout fee.",
  // What was sent: only what Stripe confirmed.
  sent: "Sent to your Stripe payout account: {amount}, in US dollars.",
  /** For a host who is paid in her own name: `{amount}` is in her own money. */
  paidOwn: "Paid to your bank from your own Stripe account: {amount}.",
  chargeTaken: "The payout fee that was taken: {charge}. The amount above is what was sent after it.",
  /** To a host who deleted her account, who is told of no payout fee when none was taken. */
  nothingSent: "Nothing was sent.",
  notSent: "Not sent in this collection: {amount}.",
  /**
   * A share with no clear answer from Stripe yet: never named as sent. Four readings of one line, each whole: with
   * or without the payout fee it carries, and where the money is if it went through (in her Stripe payout
   * account; on its way to her bank for a host who is paid in her own name).
   */
  checking: "Still being checked: {amount}. We have no clear answer from Stripe for it yet. If it went through, it is in your Stripe payout account.",
  checkingWithCharge: "Still being checked: {amount}, with a payout fee of {charge}. We have no clear answer from Stripe for it yet. If it went through, it is in your Stripe payout account.",
  checkingOwn: "Still being checked: {amount}. We have no clear answer from Stripe for it yet. If it went through, it is on its way to your bank.",
  checkingOwnWithCharge: "Still being checked: {amount}, with a payout fee of {charge}. We have no clear answer from Stripe for it yet. If it went through, it is on its way to your bank.",
  /** A share that only carries the charge: nothing of it is being checked in cents. */
  chargeChecking: "Still being checked: a payout fee of {charge}. We do not know yet whether it is taken.",
  // When what did not go is tried again: one of the three.
  /** A host who deleted her account. */
  tryAgainDeleted: "We try again by ourselves. You do not need to do anything.",
  /** A host who is paid in her own name. */
  tryAgainDaily: "We try again by ourselves, about once a day.",
  /** A host who was silent for 90 days. */
  tryAgainSilent: "If you have not used your account by then, we try again in about 30 days.",
  // What Stripe does with what it received: for a host in the United States, and for one abroad.
  stripePays: "Stripe pays what it received to your bank account.",
  stripePaysAbroad: "Stripe pays what it received to your bank account. If your bank account is not in US dollars, Stripe turns the dollars into your own money when it pays your bank, at its exchange rate of that moment.",
  /** `{button}`: the button "Collect earnings" of her earnings box, as it reads there. */
  collectYourself: 'You can collect your earnings yourself with "{button}" on your Hosting page.',

  // A silent host's earnings could not be sent (plans/79, decision 11).
  couldNotSend: "You have {amount} waiting at {app}. You have not used your account for 90 days, so we tried to send it to your payout account ourselves, less the usual payout fee of 25 cents. It could not be sent, and nothing was taken.",
  staysYours: "The money stays yours. Sign in and look at your payout details on your Hosting page. While you do not use your account, we try again about once a month. We do not write to you about this again while nothing changes.",

  /**
   * A weekly payment could not be sent because her payout account is not ready (plans/209, decision 5; the
   * founder's sentence). Written once, and not again until a payment has gone through. `{amount}`: what was to be
   * sent, "$94.50". `{earnings}`: the part "Earnings" of her Hosting page, as that page names it.
   */
  weeklyCouldNotSend: "We could not send your weekly payment of {amount}: your payout account at Stripe is not ready. Nothing was taken. Please check your payout details under {earnings}. We try again once a day.",

  // The reminder: what happens after 90 days, as the Host Agreement says it (section 7.7).
  afterNinetyDays: "If you do not use your account for 90 days, we send what is ready to your payout account ourselves, less the usual payout fee of 25 cents.",

  // A payment from a host's OWN Stripe account to her bank came back (plans/78, piece 3c). `{amount}`: in her own money.
  ownCameBack: "We had Stripe pay {amount} of your earnings to your bank. Your bank sent the payment back, so the money is in your Stripe account again. Nothing is lost.",
  /** `{gettingPaid}`: the part "Earnings" of her Hosting page, as that page names it. */
  ownCheckDetails: 'This mostly happens when the bank details at Stripe are wrong or the bank account is closed. Please check them: on your host page, under "{gettingPaid}", open Stripe\'s form and look at your bank account.',
  /** `{button}`: the button "Collect earnings". */
  ownNoPress: 'You do not need to press "{button}" again. We try the payment again by ourselves, about once a day, until it goes through.',
  /** In place of the two above for a host who deleted the account: she has no host page any more. */
  ownWriteToUs: "This mostly happens when the bank details at Stripe are wrong or the bank account is closed. Please write to us at {supportEmail}, and we will help you put your bank details right.",
  ownTriedAgain: "We try the payment again by ourselves, about once a day, until it goes through.",

  // A payment from her Stripe PAYOUT account to her bank came back (plans/79, part 4). `{amount}`: as Stripe paid
  // it, in the money of her bank account. Four readings of the first paragraph, each whole: with or without the
  // bank's reason (`{reason}`: one of the other area's), and for the payout account she had before she moved.
  cameBack: "Stripe paid {amount} from your payout account to your bank, and your bank sent the payment back. Nothing is lost: Stripe put the money back into your Stripe payout account.",
  cameBackWhy: "Stripe paid {amount} from your payout account to your bank, and your bank sent the payment back. The reason Stripe gives: {reason}. Nothing is lost: Stripe put the money back into your Stripe payout account.",
  cameBackEarlier: "Stripe paid {amount} from the payout account you had before you moved to your bank, and your bank sent the payment back. Nothing is lost: Stripe put the money back into that Stripe payout account.",
  cameBackEarlierWhy:
    "Stripe paid {amount} from the payout account you had before you moved to your bank, and your bank sent the payment back. The reason Stripe gives: {reason}. Nothing is lost: Stripe put the money back into that Stripe payout account.",
  /** What she does about it. `{gettingPaid}`: the part "Earnings" of her Hosting page; `{button}`: "Collect earnings". */
  checkDetails:
    'Stripe cannot pay your bank until your bank details there are right. Please check them: on your host page, under "{gettingPaid}", open Stripe\'s form and look at your bank account. Once they are right, Stripe pays the money to your bank on one of its next payout days. You do not need to press "{button}" again. If you cannot open the form, write to us at {supportEmail}.',
  /** The same for the payout account she had before she moved. `{update}`: the button under that account, "Update its bank details at Stripe". */
  checkDetailsEarlier:
    'Stripe cannot pay your bank until your bank details there are right. Please check them: on your host page, under "{gettingPaid}", press "{update}" below your earlier payout account and look at the bank account there. Once they are right, Stripe pays the money to your bank on one of its next payout days. You do not need to press "{button}" again. If you cannot open the form, write to us at {supportEmail}.',
  /** In their place for a host who can no longer sign in: she has no host page. */
  writeToUs: "Stripe cannot pay your bank until your bank details there are right. Please write to us at {supportEmail}, and we will help you put them right.",

  // Her price came down because the founder lowered her top price (plans/48). `{top}`: the new highest price,
  // which is her price now; `{was}`: her price before. Both per hour, as she types her price (plans/194, part 2).
  topPriceSubject: "Your price on {app} is now {top} per hour",
  topPriceChanged: "The highest price your {app} page can charge has changed: it is now {top} per hour.",
  topPriceWas: "Your price was {was} per hour, which is more than that, so we have set it to {top}. New requests are at the new price. Requests and calls already made keep the price they were made at.",
  /** Over the link to her Hosting page. */
  topPriceChange: "You can change your price on your Hosting page. The highest it can be is {top} per hour:",
} as const;
export type PayoutEmailTerms = typeof PAYOUT_EMAIL_TERMS;
