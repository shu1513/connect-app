/**
 * Money a host owes back, in sentences (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h): what
 * the website tells the host herself in her earnings box, on the page of one take-back after a refund, and in
 * the take-back paragraphs of a bank dispute's page, and what the phone app says too
 * (plans/45-phone-apps/16b-money-owed-back.md). One file, so that the two cannot drift apart. Two areas:
 *
 * - "owed" (`OWED_WORDS`): what happened and what it came to: the list's heading and links, why it is owed, the
 *   sum, a take-back that is over, and money that comes back to her.
 * - "owed-terms" (`OWED_TERMS`): what is taken from her Stripe balance and from when, that nothing is taken
 *   meanwhile, and her way to object. She relies on these, so they are an area of their own that a round of
 *   translating can leave out until a lawyer has read them (part 4, rule 3). Only the server says them.
 *
 * Only the host's side is here. What the founder reads stays written in the website's pages. So do the words a
 * person typed (the reason for a refund, an objection, the answer to one): the pages print them into the blank of
 * their line, and the app is never sent them.
 *
 * Every line is one whole sentence, or a run of whole sentences, each with blanks for its amounts. Where a line
 * was put together from pieces before, each reading is a sentence of its own now.
 *
 * Not here, on purpose:
 * - what "I think this is wrong" is refused with: the area "owed-refusals" (./refusal-words.ts);
 * - what the payment is called ("the payment for your call with Sam on …"): the areas "dispute" and
 *   "dispute-web" (./page-words.ts, ./web-words.ts);
 * - the messages and emails about a take-back: the areas "takeback-email" and "takeback-email-terms"
 *   (./takeback-email-words.ts), which read the sentences they share with a screen from here.
 *
 * What goes into a blank: an amount as it is written everywhere ("$12.38"); `{app}`, the app's name;
 * `{customer}`, the customer's name, or "the customer" where it cannot be said; `{supportEmail}`.
 * "<when></when>": a moment. Whoever shows it writes it out: on the page of one dispute and of one take-back,
 * and on the app's screens about a host's money, for the time zone saved on the reader's account, so that a page
 * has one zone (plans/58-one-time-zone-on-a-screen.md); on the Hosting page, the browser in its own time.
 * "<b>…</b>": an amount the page stresses. "<what></what>": what the payment is called. "<first></first>": what
 * was first owed, one of `first`. "<mail>…</mail>": the address, which the website makes a link.
 *
 * Sentences only, and no imports. The functions that pick and fill one are in ./owed-lines.ts.
 */
export const OWED_WORDS = {
  // The list in the earnings box.
  listTitle: "Money I owe back, or that was taken back",
  /** The link of an entry: to the take-back's own page, or to its dispute's page. */
  read: "Read about this",
  readDispute: "Read about this dispute",

  /**
   * One entry of the list: the amount and where it stands. An entry that is still open goes on with one or more
   * sentences of the area "owed-terms" (`list`, below).
   */
  list: {
    // Taken: all that was owed. A day only for what the app itself took; `{last}`: that part, where a person at the app took the rest by hand.
    taken: "{amount} was taken back from your Stripe balance.",
    takenOn: "{amount} was taken back from your Stripe balance on <when></when>.",
    takenLastOn: "{amount} was taken back from your Stripe balance, the last {last} on <when></when>.",
    /** After one of the three above: it turned out not to be owed. */
    notOwedAfterAll: "It has since turned out not to be owed: a person at {app} gives it back to you.",
    /** And: more was taken than she owed. */
    anotherOnTop: "Another {amount} was taken on top of it: a person at {app} gives that back to you.",
    taking: "{amount} is being taken back now.",
    settled: "{amount} was settled with {app} outside the app. Nothing more is owed for it.",
    // Still open, after a refund and after a lost bank dispute: why it is owed. What is taken, and from when, follows it.
    owedAfterRefund: "{amount} is owed back: you had collected your share of a payment that {app} then refunded.",
    owedAfterDispute: "{amount} is owed back: you had collected your share of a payment the customer's bank then took back.",
  },

  // The page of one take-back.
  titleAfterRefund: "Money owed back after a refund",
  titleAfterDispute: "Money owed back after a lost bank dispute",

  // The refund this take-back came from failed at Stripe after all.
  fellAwayHead: "This refund did not go through after all.",
  fellAway: "Stripe first confirmed it and then reported that it failed: the customer's bank sent the money back. So nothing is owed for it.",
  /** After it, when she had already paid something back. */
  fellAwayPaid: "You had already paid {amount} back for it. That money is yours: a person at {app} gives it back to you.",

  /** What was refunded, to whom and for which payment. `{amount}`: what the customer got back. */
  refunded: "{app} has given {customer} <b>{amount}</b> back for <what></what>. You had already collected your share of that payment, so the money came from {app}.",
  /** The same for a refund that failed at Stripe after all. */
  refundedFellAway: "{app} had wanted to give {customer} <b>{amount}</b> back for <what></what>. You had already collected your share of that payment, so the money came from {app}.",
  /** `{reason}`: the reason, as a person at the app typed it; in the phone app, the sentence `reasonElsewhere` of the area "host-profile". */
  whyRefunded: "Why {app} decided this refund: {reason}",

  // The sum: her share before and after the refund, then what she owes, with one sentence for each state.
  shares: "Your share of that payment was {before} before this refund and is {after} after it.",
  oweNow: "What I owe back: <b>{amount}</b>.",
  oweStill: "What I still owe back: <b>{amount}</b>.",
  owed: "What I owed back: <b>{amount}</b>.",
  hadBeenWritten: "What had been written as owed back: <b>{amount}</b>.",
  /** After the sum, where less is asked for than her share lost. */
  cutShort: "(It is less than the difference: no more than that is left of what was really sent for this payment.)",

  // A part of it that a person at the app took by hand at Stripe.
  byHandOfThat: "Of that, {amount} was taken by a reversal a person at {app} made at Stripe.",
  byHandMore: "{amount} more was owed and has been taken already, by a reversal a person at {app} made at Stripe.",
  /** Money that was taken on top of what she owed: it is hers. */
  overpaid: "{amount} was taken from your Stripe balance on top of what you owed. That money is yours: a person at {app} gives it back to you.",

  /** Where a take-back after a refund stands, once it is over or being taken. One that is still open: the area "owed-terms". */
  stands: {
    taking: "Stripe is being asked to take it back now.",
    takenOn: "Taken back from your Stripe balance on <when></when>. Nothing more is owed for it.",
    takenLastOn: "Taken back from your Stripe balance, the last {last} on <when></when>. Nothing more is owed for it.",
    paidInFull: "Paid in full. Nothing more is owed for it.",
    cancelled: "Called off. Nothing is taken, and nothing is owed for it.",
    settled: "Settled outside the app: {repaid} was paid back. Nothing more is owed for it.",
    settledCarried: "Settled outside the app: {repaid} was paid back, and {app} carries the remaining {carried}. Nothing more is owed for it.",
    /** The refund failed at Stripe after all. */
    settledFellAway: "It had been settled outside the app: {repaid} was paid back, and the rest was let go.",
  },

  /** `{objection}`: her own objection, as she typed it. */
  whatIWrote: "What I wrote: {objection}",
  /** `{answer}`: the answer, as a person at the app typed it; in the phone app, the sentence `reasonElsewhere` of the area "host-profile". */
  ourAnswer: "Our answer: {answer}",
  refused: "Stripe could not take it back yet. It is tried again once a day.",

  // The take-back paragraphs of a bank dispute's page.
  /**
   * What was first owed, where a person at the app has already taken part of it by hand: it stands in the place of
   * "<first></first>" in an entry below. With nothing taken by hand, the amount stands there alone, stressed.
   */
  first: {
    byHandStillOwed: "<b>{amount}</b> (of which {byHand} was already taken by a person at {app}, and {left} is still owed)",
    byHand: "<b>{amount}</b> (of which {byHand} was taken by a reversal a person at {app} made at Stripe)",
  },
  /** One take-back after a lost dispute, once it is over or being taken. One that is still open: the area "owed-terms". */
  entry: {
    taking: "<first></first>: Stripe is being asked to take it back now.",
    taken: "<first></first>: taken back.",
    takenOn: "<first></first>: taken back on <when></when>.",
    takenLastOn: "<first></first>: taken back, the last {last} on <when></when>.",
    cancelled: "<first></first>: called off. Nothing is taken.",
    settled: "<first></first>: settled outside the app. {repaid} was paid back. Nothing more is owed for it.",
    settledCarried: "<first></first>: settled outside the app. {repaid} was paid back, and {app} carries the remaining {carried}. Nothing more is owed for it.",
    /** The bank has since decided the other way. */
    settledLeftover: "<first></first>: it had been settled outside the app. {repaid} was paid back, and the rest was let go.",
  },
  /** Money that was taken on top of a dispute's take-back: it is hers. */
  disputeOverpaid: "{amount} was taken from your Stripe balance on top of this. That money is yours: a person at {app} gives it back to you.",
  /** The bank decided the other way after she had paid: what she really paid back comes back to her. */
  leftover: "The bank has since let the payment stand. A person at {app} gives the {amount} you paid back to you again.",

  // Said by the phone app only. (What stands there in the place of typed words, "The reason is in the email we sent
  // you, and on the website.", stands once, in the area "host-profile": ./owed-lines.ts reads it from there.)
  /**
   * Above a dispute's take-back while the dispute is lost. The notice email opens with this very sentence
   * (./takeback-words.ts): a sentence stands once.
   */
  lost: "The dispute {customer}'s bank had opened over <what></what> is lost: the bank decided for the customer and took the money back from {app}. You had already collected your share of that payment.",
  /** Above it once the bank has changed its decision: the loss is told as what it was. */
  lostAtFirst: "The dispute {customer}'s bank had opened over <what></what> was lost at first: the bank had decided for the customer and taken the money back from {app}. You had already collected your share of that payment.",
} as const;
export type OwedWords = typeof OWED_WORDS;

export const OWED_TERMS = {
  /** An entry of the list in the earnings box that is still open. */
  list: {
    /** The app does not take this one by itself. */
    waiting: "{amount} is owed back: {app} refunded a payment you had already collected. {app} does not take it by itself; a person at {app} will write to you about it.",
    objected: "{amount} is owed back, and you told us this is wrong. Nothing is taken until we have answered you.",
    // After "… is owed back: you had collected your share of a payment …" (the area "owed"): what is taken, and from when.
    takeFrom: "{app} asks Stripe to take it from your Stripe balance from <when></when>.",
    takeAfterNotice: "{app} asks Stripe to take it from your Stripe balance not before 14 days after our email about it reached you.",
    takeAfterAnswer: "{app} asks Stripe to take it from your Stripe balance not before 3 days after our answer to your objection reached you by email.",
    /** After one of the two above, where our email did not arrive. */
    notReached: "We could not reach you by email about this, so nothing is taken for now; please check the email address of your account.",
    /** And last, while she can still object. */
    canObject: "If you think this is wrong, you can say so on its page; nothing is taken then until we have answered you.",
  },

  /** Where a take-back after a refund stands while it is still open. */
  stands: {
    waiting: "{app} does not take this amount by itself. A person at {app} will write to you about how it is settled. Until then nothing is taken.",
    takeFrom: "From <when></when>, {app} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.",
    notConfirmed: "We could not confirm that our email about this reached you, so nothing is taken for now. Please check the email address of your account, or write to us.",
    takeAfterAnswer: "We have answered your objection. {app} asks Stripe to take it back, not before 3 days after our answer reached you by email.",
    takeAfterNotice: "{app} asks Stripe to take it back from your Stripe balance, not before 14 days after our email about it reached you. Until then nothing is taken.",
    objected: "You told us this is wrong. Nothing is taken until we have answered you.",
  },

  /** One take-back after a lost dispute while it is still open. `<first></first>`: what was first owed (the area "owed"). */
  entry: {
    takeFrom: "<first></first>: from <when></when>, {app} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.",
    takeAfterAnswer: "<first></first>: we have answered your objection. {app} asks Stripe to take it back, not before 3 days after our answer reached you by email.",
    takeAfterNotice: "<first></first>: {app} asks Stripe to take it back from your Stripe balance, not before 14 days after our email about it reached you. Until then nothing is taken.",
    objected: "<first></first>: you told us this is wrong. Nothing is taken until we have answered you.",
  },
  /** On a dispute's page, under a take-back whose email did not arrive. */
  notDelivered: "We could not reach you by email about this, so nothing is taken for now. Please check the email address of your account, or write to us.",
  handHold: "A person at {app} is checking something about this one. Nothing is taken until they have.",

  // Her way to object.
  objectLabel: "If you think this is wrong, tell us why. Nothing is taken until a person at {app} has answered you.",
  objectButton: "I think this is wrong",
  /** What the press of "I think this is wrong" answers. */
  objectionTaken: "We have your objection. Nothing is taken until a person at {app} has answered you.",
  writeTo: "If you think this is wrong, write to <mail>{supportEmail}</mail>.",
  /** Under a dispute's take-backs, once an objection was answered. */
  writeToStill: "If you still think this is wrong, write to <mail>{supportEmail}</mail>.",
} as const;
export type OwedTerms = typeof OWED_TERMS;
