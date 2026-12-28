/**
 * What a HOST is told, in a message from the app and by email, about money she owes back and money that was taken
 * back (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5g), in sentences. Two areas:
 *
 * - "takeback-email" (`TAKEBACK_EMAIL`): what HAPPENED: a dispute was lost, a refund was given, Stripe has taken
 *   the money, a person at the app took it by hand, a refund did not go through after all; why a message comes
 *   again; and the subject lines that only say such a thing.
 * - "takeback-email-terms" (`TAKEBACK_EMAIL_TERMS`): what she OWES and how it is worked out, what is taken from
 *   which money and from when, until when she can object and what that does, what is not owed any more, and what
 *   the app or a person at the app does next. She relies on these, so they are an area of their own that a round
 *   of translating can leave out until a lawyer has read them (part 5, rule 8).
 *
 * Both are written in the language of the host who RECEIVES the message, and kept as written. Only the server
 * says them: the phone apps never carry them, and no file of the apps' door reads them (a take-back can be about
 * a tip or a contribution).
 *
 * Only the host's words are here. What the founder is told stays written in ./takeback-words.ts, in English.
 *
 * Every entry is one whole sentence, or a run of whole sentences that belong together, with blanks. A paragraph
 * of a message is one entry, or several put one after the other with a space between them. Where a sentence was
 * put together from pieces before, each reading is a sentence of its own now.
 *
 * Not here, on purpose, because a sentence stands once and a screen says the same (./owed-words.ts):
 * - "The dispute {customer}'s bank had opened over … is lost: …" (`lost`, the area "owed");
 * - "{app} has given {customer} {amount} back for …" (`refunded`), "Why {app} decided this refund: {reason}"
 *   (`whyRefunded`) and "Your share of that payment was {before} before this refund and is {after} after it."
 *   (`shares`), all of the area "owed";
 * - "{app} does not take this amount by itself. …" (`stands.waiting`, the area "owed-terms");
 * - the names of things on her screens that a sentence here names: the button "I think this is wrong"
 *   (`objectButton`, the area "owed-terms"), "My earnings" (the area "hosting") and "Hosting" (the area "frame").
 *   They stand in the blanks `{button}`, `{earnings}` and `{hosting}`;
 * - what the payment is called ("the payment for your call with Sam on …"): the areas "dispute" and
 *   "dispute-web" (./page-words.ts, ./web-words.ts). It stands at "<what></what>".
 *
 * What goes into a blank: an amount as it is written everywhere ("$12.38"); `{app}`, the app's name;
 * `{customer}`, the customer's name; `{supportEmail}`. "<when></when>": a moment, written out for the time zone
 * saved on her account, in the language of its sentence.
 *
 * Sentences only, and no imports. The functions that pick and fill one are in ./takeback-words.ts.
 */
export const TAKEBACK_EMAIL = {
  // Subject lines that say what happened.
  /** Stripe has taken it: after a lost dispute, at once out of her own Stripe account, and after a refund. */
  takenSubject: "{app} has taken back {amount}",
  /** The bank decided the other way after she had paid. */
  leftoverSubject: "A bank dispute was decided for you after all: {amount}",
  /** A person at the app recorded that it was settled outside the app. */
  settledSubject: "Settled: the {amount} you owed {app}",
  /** A reversal a person at the app made by hand at Stripe was counted for what she owed. `{amount}`: what was counted. */
  countedSubject: "{amount} was taken back from your Stripe balance",

  // Stripe has taken it.
  /** A host paid in her own name, whose dispute was lost before she had collected. */
  takenAtOnce: "Stripe has taken {amount} back out of your Stripe account, for <what></what>: the dispute {customer}'s bank had opened over it was lost, and the bank gave the money back to {customer}.",
  taken: "Stripe has taken {amount} back from your Stripe balance, for <what></what>: the dispute {customer}'s bank had opened over it was lost, and you had already collected your share.",
  refundTaken: "Stripe has taken {amount} back from your Stripe balance, for <what></what>: {app} had refunded {customer} after you had collected your share.",

  // The bank decided the other way after the money was taken, or after she had paid it back herself.
  leftoverTaken: "{app} had taken {amount} back from you for <what></what>, after the bank decided for the customer. The bank has now looked at it again and let the payment stand.",
  leftoverPaid: "You had paid {amount} back to {app} for <what></what>, after the bank decided for the customer. The bank has now looked at it again and let the payment stand.",

  // Her objection, and the answer to it.
  objected: "You told us that taking {amount} back for <what></what> is wrong. A person at {app} will read what you wrote and answer you.",
  /** The answer itself follows on lines of its own, as a person at the app typed it. */
  ourAnswer: "We have looked at what you wrote about the {amount} for <what></what>. Our answer:",

  // The notice once more.
  again: "We are sending this again because we could not confirm that our first message about it reached you by email.",
  /** In a notice sent again after her objection was answered. The answer follows on lines of its own, as it was typed. */
  weAnswered: "You told us this is wrong, and we answered:",

  /** In the place of the reason for a refund, where a person at the app typed none: it stands in the blank of "Why {app} decided this refund: {reason}". */
  noReason: "{app} decided it in the host's place.",

  /** A reversal a person at the app made by hand at Stripe paid (part of) what she owed. `{amount}`: what was counted. */
  countedByHand: "{amount} was taken back from your Stripe balance for <what></what>, by a person at {app}. It is counted for the money you owed back for that payment.",

  // The refund her take-back came from did not go through after all.
  refundFailed: "{app} had refunded {customer} for <what></what> after you had collected your share. That refund did not go through after all: the customer's bank sent the money back.",
  /** A refund that had made her share smaller before she collected failed after all. */
  refundBeforeCollecting: "{app} had refunded {customer} part of <what></what> before you collected, so your share was smaller when it was sent to you. That refund did not go through after all: the customer's bank sent the money back.",

  /** An earlier refund of the same payment failed after all, so a later refund's take-back comes out lower. `{was}`: what had been written as owed. */
  lowered: "We had written that you owe {app} {was} back. An earlier refund of the same payment (<what></what>) did not go through after all: the customer's bank sent it back. With that one gone, this refund takes less off your share than we had worked out.",
} as const;
export type TakebackEmail = typeof TAKEBACK_EMAIL;

export const TAKEBACK_EMAIL_TERMS = {
  // Subject lines that say what is owed, what is taken, or that it is not.
  /** The notice after a lost bank dispute. */
  owedSubject: "{app} will ask Stripe to take back {amount}: a bank dispute was lost",
  /** The notice after a refund given once she had collected. */
  refundOwedSubject: "{app} will ask Stripe to take back {amount}: a payment you had collected was refunded",
  /** The same where the app does not take it by itself. */
  refundWaitingSubject: "You owe {app} {amount}: a payment you had collected was refunded",
  /** A take-back after a lost dispute is called off. */
  notTakenSubject: "Nothing is taken back after all: {amount}",
  /** A take-back after a refund is called off, or its refund failed, or nothing is left of it. */
  nothingOwedSubject: "Nothing is owed after all: {amount}",
  /** What a person at the app already took covers all that is owed now. */
  nothingMoreSubject: "Nothing more is owed: {amount}",
  lessSubject: "Less is owed than we wrote: {owed} instead of {was}",
  objectedSubject: "We have your objection: {amount} is not taken for now",
  answeredSubject: "Our answer to your objection: {amount} is taken back after all",
  /** Money she had paid back turned out not to be owed. */
  owesYouBackSubject: "{app} owes you {amount} back",
  /** A part of her share was never sent to her. */
  owesYouSubject: "{app} owes you {amount}",

  /**
   * How the amount is worked out. One paragraph: the sentences that fit, one after the other. `{owed}`: what was
   * first owed, which the sum comes to.
   */
  sum: {
    // After a lost bank dispute.
    /** First, where refunds given after the sending had already taken part of her share. */
    afterRefunds: "You were sent {sent} for this payment. Refunds given after that had already taken {took} off your share, which left {left}.",
    /** The bank disputed only a part of the charge: `{disputed}` of the `{of}` that was left of it. */
    partOfSent: "The bank took back {disputed} of the {of} that was left of the charge, so the same part of the {sent} you were sent is owed, rounded down to the cent: {owed}.",
    /** The same after `afterRefunds`. */
    partOfLeft: "The bank took back {disputed} of the {of} that was left of the charge, so the same part of the {left} that was left of your share is owed, rounded down to the cent: {owed}.",
    /** The bank took all of it, after `afterRefunds`. */
    allLeft: "The bank took back all that was left of the payment, so {owed} is owed.",
    whole: "You were sent {sent} for this payment, and the bank took the whole payment back, so {owed} is owed.",
    /** After the sum, where less than that is asked for. */
    cappedBank: "(It is less than that: no more is owed than the bank took back.)",
    cappedTransfer: "(It is less than that: no more than this can be taken out of that transfer.)",
    /** Last: a person at the app has already taken part of it by hand at Stripe. `{amount}`: what is still owed. */
    byHand: "Of that, {taken} has already been taken from your Stripe balance by a person at {app}, so {amount} is still owed.",
    bankFees: "The bank's own fees are not charged to you.",
    // After a refund: these follow "Your share of that payment was {before} before this refund and is {after} after it." (the area "owed").
    difference: "The difference is what you owe back: {owed}.",
    differenceCut: "That difference is more than is left of the {sent} that was really sent to you for this payment, so what you owe back is less than the difference: {owed}.",
  },

  // What is taken, from which money, and from when.
  takeFrom: 'From <when></when>, {app} will ask Stripe to take {amount} back from your Stripe balance. Until then nothing is taken. "{earnings}" on your {hosting} page shows the day.',
  /** The same while the day is not known yet: it is 14 days after the notice email was really sent. */
  takeAfterNotice: 'From 14 days after this message reached you by email, {app} will ask Stripe to take {amount} back from your Stripe balance. Until then nothing is taken. "{earnings}" on your {hosting} page shows the day.',
  /** After the answer to her objection. */
  takenAfterAll: 'So {app} will ask Stripe to take {amount} back from your Stripe balance after all: not before 3 days after this message reached you by email, and not before the day the first notice named. "{earnings}" shows the day.',
  /** In a notice sent again after her objection was answered. */
  takenAfterAgain: 'So {app} will ask Stripe to take {amount} back from your Stripe balance: not before 14 days after this message reached you by email. "{earnings}" on your {hosting} page shows the day.',
  /** A host paid in her own name, whose share was still in her own Stripe account. */
  notYetCollected: "You had not collected your share of this payment yet, so it was still in your Stripe account. It had not gone to your bank, and nothing is taken from your bank.",

  // Her way to object. `{button}`: the button's name on the page.
  objectOnDisputePage: 'If you think this is wrong, say so before that day: press "{button}" on this dispute\'s page in the app (it is linked from this message and from "{earnings}"). From the moment you press it, nothing is taken until a person at {app} has looked at it and answered you.',
  objectOnOwnPage: 'If you think this is wrong, say so before that day: press "{button}" on this take-back\'s page in the app (it is linked from this message and from "{earnings}"). From the moment you press it, nothing is taken until a person at {app} has looked at it and answered you.',
  emailStopsNothing: "You can also write to us at {supportEmail}. An email does not stop the taking by itself: it stops only when a person at {app} has put a hold on it, which can take a working day or longer. If the day is near, use the button.",
  /** After "I think this is wrong". */
  untilAnswered: "Until you have that answer, nothing is taken for this take-back.",
  // ("If you think this is wrong, write to us at {supportEmail}." stands once, with a dispute's messages: the area
  // "dispute-email", ./email-words.ts.)
  stillWrong: "If you still think this is wrong, write to us at {supportEmail}.",

  // It is over.
  nothingMoreForThis: "Nothing more is owed for this. If you think this is wrong, write to us at {supportEmail}.",
  nothingMoreForTakeBack: "Nothing more is owed for this take-back. If you think this is wrong, write to us at {supportEmail}.",
  /** Called off after a lost dispute: because the bank decided the other way after all, or by a person at the app. */
  calledOffWon: "We had written that {app} would take {amount} back for <what></what>. That is called off: the bank looked at the dispute again and let the payment stand. Nothing is taken for this take-back.",
  calledOffByUs: "We had written that {app} would take {amount} back for <what></what>. That is called off: {app} looked at it and decided not to take it. Nothing is taken for this take-back.",
  /** Called off after a refund. */
  refundCalledOff: "We had written that you owe {app} {amount} for <what></what>, after a refund. That is called off: {app} looked at it and decided to carry it. Nothing is taken, and nothing is owed for it.",
  /** Settled outside the app. */
  settledNothingMore: "Nothing is taken from your Stripe balance for it, and nothing more is owed. If this is not right, write to us at {supportEmail}.",
  /** After a reversal made by hand was counted: `{left}` is what is still owed. */
  countedStillOwed: "{left} of it is still owed. If this is not right, write to us at {supportEmail}.",
  countedNothingMore: "Nothing more is owed for it. If this is not right, write to us at {supportEmail}.",
  /** The refund her take-back came from failed, and she had paid nothing for it. */
  shareWholeAgain: "So your share of that payment is whole again, and the {amount} we had written that you owe is not owed. Nothing is taken for it.",

  /**
   * The amount where it was taken in her own money (a payment made in her own name) and the payment was in another
   * money: "$12.38 (about €11.20)". It stands in the `{amount}` of the other sentences. `{own}`: the amount in her
   * money, written out. Never used for a payment in her own money: that amount is said once ("A$37.50"). Here, with
   * the sentences it mostly stands in: held back with them, it stays English inside them.
   */
  amountInOwn: "{amount} (about {own})",

  // What says whose money it is, and that what she owed is settled (moved here from "takeback-email" after Astra's
  // read: they state a right to money, like the sentences around them).
  // Settled outside the app. `{repaid}`: what she paid back; `{carried}`: what the app lets go.
  settled: "{app} has recorded that the {amount} you owed for <what></what> is settled: you paid back {repaid}.",
  settledCarried: "{app} has recorded that the {amount} you owed for <what></what> is settled: you paid back {repaid}, and {app} carries the remaining {carried}.",
  /** After it, when she had already paid something back for it. */
  alreadyPaidBack: "You had already paid {amount} back for it (taken from your Stripe balance, or paid by you). That money is yours.",

  // A reversal made by hand took money for a take-back that had already ended.
  twiceSettled: "{amount} was taken from your Stripe balance for <what></what>, by a person at {app}, although what you owed back for that payment had already been settled. That money is yours.",
  twiceCalledOff: "{amount} was taken from your Stripe balance for <what></what>, by a person at {app}, although {app} had called that take-back off. That money is yours.",

  // Money that comes back to her. The app does not give it back by itself: a person does.
  givenBack: "A person at {app} will look at this and give the {amount} back to you. You do not need to do anything; if you hear nothing within a few days, write to us at {supportEmail}.",
  givenBackAtOnce: "A person at {app} will give the {amount} back to you. You do not need to do anything; if you hear nothing within a few days, write to us at {supportEmail}.",
  neverSent: "So {amount} of your share was never sent to you. A person at {app} will look at this and send it to you. You do not need to do anything; if you hear nothing within a few days, write to us at {supportEmail}.",

  // A take-back that comes out lower, after "We had written that you owe {app} {was} back. …" (the area "takeback-email").
  loweredNothing: "Nothing is owed for it any more, and nothing is taken.",
  loweredCovered: "What has already been taken from your Stripe balance for it covers all that is owed now. Nothing more is taken.",
  loweredNow: "What you owe for it is now {owed}. Everything else stays as it was: the day, and how to tell us that you think it is wrong.",
  /** `{taken}`: what a person at the app has already taken of it by hand. */
  loweredNowByHand: "What you owe for it is now {owed}, of which {taken} has already been taken. Everything else stays as it was: the day, and how to tell us that you think it is wrong.",
} as const;
export type TakebackEmailTerms = typeof TAKEBACK_EMAIL_TERMS;
