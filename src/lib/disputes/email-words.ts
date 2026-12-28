/**
 * What a host and a customer are WRITTEN about a bank dispute, in sentences
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5f; plans/47-bank-disputes.md, parts 1 and
 * 2): the message on their Messages page and the email that carries the same words. Each is written once, in the
 * language of the person who receives it, and kept as written. Two areas:
 *
 * - "dispute-email" (`DISPUTE_EMAIL`): the subjects, the sentence that opens a message, what the payment is
 *   called as its customer calls it, and where to write.
 * - "dispute-email-terms" (`DISPUTE_EMAIL_TERMS`): what a person is told about their money and their rights: until
 *   when a host may choose and what happens if she does not, what is held back and for how long, what the customer
 *   cannot do while the dispute is open, how the bank decided and what that means for the money. An area of its
 *   own, so that a round of translating can leave it out until a lawyer has read it (part 5, rule 8).
 *
 * Only the server says them, and only in an email and a message: the phone apps carry neither area, no file of
 * their door reads them, and the apps never show a message about a dispute
 * (src/lib/app-door/connect-message-rules.ts). So a sentence here may name a tip or a contribution.
 *
 * Every sentence must be true of the app as it is. The words speak only of THIS dispute and of the amount it is
 * about: another dispute on the same payment, or another reason, can still hold the money, so a host is sent to
 * her earnings for what can be collected.
 *
 * Not here, on purpose (a sentence stands once):
 * - what the payment is called as its HOST calls it: the areas "dispute" and "dispute-web" (./page-words.ts,
 *   ./web-words.ts), which her dispute's page reads too;
 * - the bank's reason: the area "dispute" (`reasons`);
 * - "This is a dispute about the card network's own rules. …": the area "dispute-terms" (`means.network`);
 * - "My earnings" and "Hosting": the areas "hosting" and "frame", which name those two places;
 * - what the founder is written: ./words.ts, English for good.
 *
 * What goes into a blank: `{app}`, the app's name; `{customer}` and `{host}`, a person's name; `{amount}`, the
 * disputed amount as it is written everywhere ("$40.00"); `{supportEmail}`; `{when}`, a moment written out for the
 * receiver's time zone in the sentence's language; `{reason}`, the bank's reason. "<what></what>": what the
 * payment is called, one of the names under `what` here or in the host's areas. "<when></when>", in such a name:
 * when the call began.
 *
 * Sentences only, and no imports. The functions that pick and fill one are in ./email-lines.ts.
 */
export const DISPUTE_EMAIL = {
  /**
   * What the payment is called, as its CUSTOMER calls it. Each stands in the place of "<what></what>" in a
   * sentence of `customer` below. `{project}`: the host's project, as she named it.
   */
  what: {
    call: "the payment for your call with {host} on <when></when>",
    callAdded: "the payment for your call with {host} on <when></when> (the time added during the call)",
    month: "a payment for your membership with {host} (month {number})",
    tip: "a tip you gave {host}",
    tipOn: "a tip for the call on <when></when> you gave {host}",
    contribution: "a contribution you gave {host}",
    contributionTo: 'a contribution to "{project}" you gave {host}',
  },

  // The subject of the message that a dispute has ended, for the host and the customer alike.
  closedQuestionSubject: "The bank's question about a payment is closed",
  closedDisputeSubject: "The bank's dispute about a payment is closed",
  wonSubject: "A bank dispute has ended: the payment stands",

  /** To the host of the payment. */
  host: {
    // The bank asked a question about a payment.
    questionSubject: "{customer}'s bank is asking about a payment",
    questionOpening: "{customer}'s bank has asked about <what></what> ({amount}).",
    questionMeans: "This is a question from the bank, not yet a dispute. It often means the customer did not recognise the payment on their statement.",
    /** Only while the bank waits and the app answers by itself. */
    answering: "{app} is answering it now, with its record of this payment.",

    // The bank opened a dispute.
    disputeSubject: "{customer}'s bank is disputing a payment",
    disputeOpening: "{customer}'s bank has opened a dispute over <what></what> ({amount}).",
    disputeMeans: "This means the customer asked their bank to take the payment back.",
    /** `{reason}`: one of the reasons of the area "dispute", which begin with a small letter. */
    reason: "The bank's reason: {reason}.",
    /** The last line of both. */
    noContact: "Please do not contact the customer about it.",

    // A dispute that was already waiting can now be chosen about.
    choiceSubject: "You can now choose what {app} does about {customer}'s dispute",
    choiceOpening: "{customer}'s bank has an open dispute over <what></what> ({amount}).",

    // The dispute is lost.
    lostSubject: "A bank dispute has ended: the bank decided for the customer",
    writeIfWrong: "If you think this is wrong, write to us at {supportEmail}.",
  },

  /** To the customer whose bank it is. */
  customer: {
    // Their bank asked a question about a payment.
    questionSubject: "Your bank asked us about a payment on {app}",
    questionOpening: "Your bank has asked us about <what></what> ({amount}).",
    questionMeans: "If you did not recognise the payment on your statement: this is what it was for. You do not need to do anything.",
    /** In both opening messages. */
    wentWrong: "If something went wrong, write to us at {supportEmail} and a person will look at it.",

    // Their bank opened a dispute.
    disputeSubject: "Your bank opened a dispute about a payment on {app}",
    disputeOpening: "Your bank told us that you disputed <what></what> ({amount}).",
    mistake: "If that was a mistake, or you did not recognise the payment on your statement, you can ask your bank to withdraw the dispute.",

    // The dispute has ended.
    lostSubject: "A bank dispute has ended: your bank decided in your favour",
    /** Under the news that the bank let the payment stand. */
    writeIfWrong: "If you think that is wrong, write to us at {supportEmail}.",
  },
} as const;
export type DisputeEmailWords = typeof DISPUTE_EMAIL;

export const DISPUTE_EMAIL_TERMS = {
  /** To the host of the payment. */
  host: {
    // What the app does next about a dispute, and whether she has a say: one of these four, or the sentence about
    // the card network's own rules (the area "dispute-terms").
    alreadyDeciding: "The bank is already deciding, so there is nothing to choose.",
    noAnswer: "The bank takes no answer to this dispute, so there is nothing to send. It decides by itself.",
    /** `{when}`: until when she may choose. */
    choose: "You choose what {app} does: fight the dispute, or give the money back. Choose by {when} on the dispute's page. If you do not choose by then, {app} fights it: it sends the bank its record of this payment.",
    noTime: "There is no time left to ask you before the bank's deadline, so {app} is fighting it now: it sends the bank its record of this payment.",

    // What is held back while it is open.
    questionHeld: "While the bank's question is open, the money for this payment cannot be collected. We will tell you how it ends.",
    disputeHeld: "While the dispute is open, the money for this payment cannot be collected.",
    bankDecides: "The bank decides how it ends, which can take up to three months. We will tell you when it has.",

    // It ended with no decision: a question that stayed quiet, or a dispute that was stopped before the bank decided.
    closedQuestion: "The question {customer}'s bank had about <what></what> ({amount}) is closed, and it did not become a dispute.",
    closedDispute: "The dispute {customer}'s bank had about <what></what> ({amount}) was closed without a decision by the bank.",
    closedFrees: "It no longer holds the money back.",

    // The bank let the payment stand.
    won: "The dispute {customer}'s bank had opened over <what></what> ({amount}) has ended: the bank let the payment stand.",
    wonFrees: "This dispute no longer holds the money back.",
    /** After either of the two. `{earnings}`: the name of "My earnings"; `{hosting}`: the name of the Hosting page. */
    earnings: '"{earnings}" on the {hosting} page shows when the money for this payment can be collected.',

    // The bank decided for the customer.
    lost: "The dispute {customer}'s bank had opened over <what></what> has ended: the bank decided for the customer, and the {amount} does not come back to {app}.",
    lostShare:
      "Your share of that money is no longer yours, and the money for this payment stays held back. If you had already collected it, {app} asks Stripe to take it back from your Stripe balance: you get a message with the amount first, and nothing is taken for 14 days after that.",
    /**
     * In its place when the bank's figure is in another money than the payment (plans/182, part 14;
     * takeback-rules.ts, `bankInOtherMoney`): the app takes nothing by itself then, a person settles it. So the
     * sentence stops before the message and the 14 days.
     */
    lostShareBankOtherMoney: "Your share of that money is no longer yours, and the money for this payment stays held back.",
  },

  /** To the customer whose bank it is. */
  customer: {
    // While a dispute is open.
    cannotStart: "While the dispute is open, you cannot start anything new that costs money on {app}: no new request for a call, no added time, no tip, no contribution and no new membership.",
    /** After it, when the disputed payment was a membership's month. */
    membershipEnds: "This dispute also ends your membership with {host}, and calls booked from that membership are cancelled. Anything else you have already booked or agreed to stays as it is.",
    /** After it, for every other payment. */
    bookedStays: "That changes nothing about calls you have already booked, or anything else you have already agreed to.",
    bankDecides: "Your bank decides how this ends, which can take up to three months. We will tell you when it has.",

    // It ended with no decision.
    closedQuestion: "The question your bank had about <what></what> ({amount}) is closed, and it did not become a dispute.",
    closedDispute: "The dispute your bank had about <what></what> ({amount}) was closed without a decision by the bank.",
    /** After a question that is closed. */
    nothingChanges: "Nothing changes for you.",
    /** After a dispute that ended and no longer stops them. It speaks of this dispute alone: another one of theirs may still be open. */
    paysAgain: "This dispute no longer keeps you from starting new bookings and payments on {app}.",

    // Their bank let the payment stand.
    won: "The dispute your bank had opened over <what></what> ({amount}) has ended: your bank let the payment stand.",

    // Their bank decided for them.
    lost: "The dispute your bank had opened over <what></what> has ended: your bank decided in your favour.",
    yoursAgain: "The {amount} is yours again; your bank can tell you when it shows on your account.",
    /** When the dispute was lost after the app's own proof: paying stays off for their account. */
    stopStays:
      "{app} had sent your bank its record of this payment, which shows the charge was right. Because of that, starting new bookings and payments stays switched off for your account. If you think that is wrong, write to us at {supportEmail} and a person will look at it.",
  },
} as const;
export type DisputeEmailTerms = typeof DISPUTE_EMAIL_TERMS;
