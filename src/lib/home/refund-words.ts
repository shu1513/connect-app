/**
 * The sentences of a refund after a call (the areas "refund" and "refund-terms",
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4f): the customer's way to ask, where a request
 * stands, the host's answer, "Call connection", the form with which a host gives money back, the request's short
 * status in "Past calls", and the row "Sam asked for a refund" on a host's home page.
 *
 * The founder's own words stand here and are not to be reworded (plans/173, 24 December 2026): the box says
 * "Connection issue", the trusted record is called "Call connection", and the three answers are "Full refund",
 * "Partial refund" and "No refund". A customer is never told "declined".
 *
 * Sentences only. The functions that pick and fill them are src/lib/call-page/refund-words.ts (the box),
 * src/lib/quality-member/words.ts (the app's own answer), src/lib/refunds/status-words.ts and ./refund-row.ts.
 * What the server refuses a step with is the area "refund-refusals" (src/lib/refunds/refusal-words.ts).
 *
 * Not here: the founder's own lines (answering in a host's place, closing a request), which stay English; the
 * emails about a refund, which are the areas "refund-email" and "refund-email-terms"
 * (src/lib/refunds/email-sentences.ts; they read some of the sentences here); and the notices on a phone.
 *
 * `{app}`: the app's name. A mark like `<when></when>` stands for an exact moment, which the reader's own device
 * writes in its own time zone.
 *
 * Imports nothing.
 */

export const REFUND_WORDS = {
  /**
   * A request's short status on its call's line in "Past calls", for both people of the call. "Full refund",
   * "Partial refund" and "No refund" are also the three answers a host chooses from: they stand once, here.
   */
  status: {
    /** Asked, and no answer yet. */
    asked: "Refund requested",
    full: "Full refund",
    partial: "Partial refund",
    none: "No refund",
    /** Closed by the founder, with nothing given back since the request. */
    closed: "Refund request closed",
  },

  // ---- Asking
  /** The title of the customer's way to ask, the line in the "…" menu, and the button that sends. */
  ask: "Ask for a refund",
  askNo: "Do not ask",
  /** The two reasons to choose from. */
  reasonConnection: "Connection issue",
  reasonOther: "Something else",
  /** The label of the box for a sentence or two, under each reason. */
  noteOptional: "What went wrong? (optional, one or two sentences)",
  noteNeeded: "What went wrong? (one or two sentences)",

  // ---- What a step answers with
  /** What the customer is told after sending a request. */
  sent: "Your request was sent. The host has been told and decides. You will get an email with the answer.",
  /** The app answered it in the same moment (plans/77-bad-connection-refund.md). */
  answeredAtOnce: "Your request was answered at once. What was decided, and why, is written below. You will get it by email too.",
  /** The record is no longer the one the customer was shown: nothing was sent. */
  recordChanged:
    "The connection record changed while you were looking at it (a late message from the video service). Nothing was sent. Here it is as it stands now: please look again and send your request if you still want to.",
  /** What the host is told after her answer. */
  answerSaved: "Your answer was saved and the customer has been told. The payment below shows the amount once it has been applied.",
  declineSaved: "Your answer was saved and the customer has been told.",
  /** It cannot be told what became of a step on a request. The phone app reads the request again; the website's page is loaded again. */
  notConfirmedApp: "We could not confirm what happened. Look again to see where the request stands before trying again.",
  notConfirmedPage: "We could not confirm what happened. Reload this page to see where the request stands before trying again.",
  /** A refund was asked for and what came of it cannot be told just now. Never said as a refusal, and never as "refunded". */
  refundNotKnown: "The refund was asked for, and what came of it could not be confirmed just now. Look at the payment before you try again: it may have gone through.",
  /** A member's time was given back: it is in the membership again, or its money goes to the member's card. */
  timeBackFree: "The time was given back. It is in the member's membership again.",
  timeBackCard: "The time was given back. Its money will be paid back to the member's card.",
  /**
   * What came of a card refund, as the record of it says (src/lib/payments/founder-refund.ts): sent; accepted by
   * Stripe and not confirmed yet; asked for with no answer yet; failed at Stripe after it had first gone through.
   * `{amount}`: the money. `{why}`: Stripe's own name for its reason, written as Stripe gives it.
   */
  refundSent: "The refund of {amount} was sent to the customer.",
  refundAccepted: "The refund of {amount} is on its way: Stripe has accepted it and has not confirmed it yet. The app finishes it by itself.",
  refundRecorded:
    "The refund of {amount} was recorded, and what came of it at Stripe is not confirmed yet: it may have gone through, or it may not have reached Stripe. The app finds out by itself; mostly that takes a few minutes, at the longest a day. Wait until the payment's page shows what happened, and do not refund it a second time before that.",
  refundFailedAfter: "The refund of {amount} failed at Stripe after it had first gone through: the customer did not get the money. The app is undoing its record of it, which takes a few minutes; nobody owes anything for it.",
  refundFailedAfterWhy:
    "The refund of {amount} failed at Stripe after it had first gone through ({why}): the customer did not get the money. The app is undoing its record of it, which takes a few minutes; nobody owes anything for it.",
  /** With several payments answered at once, each sentence names its own payment. `{said}`: what came of that payment, a sentence. */
  paymentSaid: "{label}: {said}",
  /** The button under "We could not confirm what happened", in the phone app. */
  lookAgain: "Look again",
  /** The "no" of each question the phone app asks once more before an answer about money is sent. */
  sureNo: "Not yet",

  // ---- A request, and where it stands
  title: "Refund request",
  /** Who asked, named by its call ("for the Dec 24, 10:45 AM call"), and the reason. `{reason}`: one of `reasonsRead`. */
  askedYou: "You asked for a refund for the <call></call> call. Reason: {reason}",
  askedName: "{customer} asked for a refund for the <call></call> call. Reason: {reason}",
  /** The two reasons as they are read back with a request. */
  reasonsRead: { connection: "Connection issue.", other: "Something else." },
  /** What a person typed, in quotation marks. */
  quoted: '"{text}"',
  /** Who answered and when, over the line of each charge. To the host who answered herself: "You". `{name}`: the host's name, or the app's. */
  answeredYou: "You answered on <when></when>:",
  answeredName: "{name} answered on <when></when>:",
  /** The same for "no refund" after the money was taken. */
  declinedYou: "You answered on <when></when>: no refund.",
  declinedName: "{name} answered on <when></when>: no refund.",
  closed: "{app} closed this request on <when></when>.",
  /** One charge's answer as it is read back, in the words she chose it with. */
  lineFull: "full refund",
  linePartial: "partial refund: no more than {amount} is charged",
  lineNone: "no refund",
  /** The same on a call with more than one charge. */
  chargeFull: "Charge {n}: full refund",
  chargePartial: "Charge {n}: partial refund: no more than {amount} is charged",
  chargeNone: "Charge {n}: no refund",
  /** Under an answer: where the amounts are. */
  smallAuto: 'The payment below shows it. While it still says "held", the answer is being applied.',
  smallAnswered: 'The exact amounts are in the payment below. While it still says "held", the answer is being applied.',
  /**
   * In the place of words a person at the app typed (the reason of a refund, a message with a decision): those are
   * not sent to the phone apps. (No email is named: only the customer is sent one, and a host reads this sentence too.)
   */
  reasonElsewhere: "The reason is on the {app} website, on this call's results page.",
  /** The message that came with an answer. `{name}`: the host's name, or the app's. */
  myMessage: 'My message: "{message}"',
  messageFrom: 'Message from {name}: "{message}"',
  /** A refund's line on a receipt with what went with it. `{line}`: the receipt's own line. `{then}`: `reasonElsewhere`. */
  lineThen: "{line}. {then}",
  lineMessage: '{line}. Message: "{message}"',
  /** A request answered by a refund, in the words of the answer itself. */
  answeredFull: "Answered: full refund.",
  answeredPartial: "Answered: partial refund.",
  nothingCharged: "Nothing was charged for this call, so there is nothing to refund. The payment below says why.",
  /** A charge that is being taken or looked at: nothing to answer yet. */
  decidingMember:
    "What this call uses from the membership is still being decided (its record is being looked at by {app}). Nothing has been used yet, and there is nothing to answer here until that is done.",
  decidingCard:
    "The charge for this call is still being decided (its record is being looked at by {app}, or the money is just being taken). Nothing has been taken from the card yet, and there is nothing to answer here until that is done.",

  // ---- The host's answer
  /** What a charge is for. */
  chargeCall: "The call itself",
  chargeAdded: "The {minutes, plural, one {# minute} other {# minutes}} added during the call",
  /** Over the three choices for one charge, before the money is taken. */
  legendRecord: "{label}: {amount} by the call's record",
  legendNotFinal: "{label} (the record is not final yet)",
  /** The same after the money was taken. */
  legendCharged: "{label}: {amount} charged",
  legendMemberUsed: "{label}: {amount} of membership time used",
  /** The middle choice, before the box she types the amount in; the box's own name for a screen reader; the word after the box. */
  partialLabel: "Partial refund:",
  partialField: "Partial refund, in US dollars",
  dollars: "US dollars",
  /** The same two for a payment in Australian dollars (plans/182, part 10). */
  partialFieldAud: "Partial refund, in Australian dollars",
  dollarsAud: "Australian dollars",
  /** The same for a payment in any other money of a host's country (plans/188): `{money}` is "euros". */
  partialFieldOwn: "Partial refund, in {money}",
  messageTo: "Message to {customer} (optional)",
  send: "Send answer",
  /** After the money was taken, where "no refund" has a button of its own. One sentence after another. */
  declineTaken: "The money for this call has been taken.",
  declineFormBelow: "To answer, give a refund with the form below (all or part), or say no here.",
  declineFormInPayment: "To answer, give a refund with the form in the payment below (all or part), or say no here.",

  // ---- Giving back, after the money was taken
  /** The button that gives back: time to a member, money to a customer who paid by card. "… more" after a first one. */
  giveBack: "Give back",
  refund: "Refund",
  giveBackMore: "Give back more",
  refundMore: "Refund more",
  giveBackLabel: "Give back to the member (US dollars, up to {amount})",
  refundLabel: "Refund to the customer (US dollars, up to {amount})",
  /** The same two for a payment in Australian dollars (plans/182, part 10): `{amount}` is "A$35.00". */
  giveBackLabelAud: "Give back to the member (Australian dollars, up to {amount})",
  refundLabelAud: "Refund to the customer (Australian dollars, up to {amount})",
  /** The same two for a payment in any other money of a host's country (plans/188): `{money}` is "euros", `{amount}` "€35.00". */
  giveBackLabelOwn: "Give back to the member ({money}, up to {amount})",
  refundLabelOwn: "Refund to the customer ({money}, up to {amount})",

  // ---- The row on a host's home page
  /** The bold beginning of the row, as her email and the box on the call's page say it. */
  rowLead: "{name} asked for a refund",
  /** After it, the call's day: "Dec 24 call". */
  rowCall: "<when></when> call",
  // (Under it, "Answer by Dec 25, 11:02 AM" is the sentence her list of requests already says: the area "host-requests", `answerBy`.)
  /**
   * The bold beginning of the row for a request the app answered by itself (plans/177-automatic-refund-row-and-my-calls.md,
   * part 1; the founder's own words, 25 December 2026). A notice: nothing waits for her. "automatic refund" is always
   * in sight: the row wraps and is never cut short.
   */
  rowAutoLead: "{name} requested and got an automatic refund",
  /** What a screen reader says for that row's "×". */
  rowAutoAway: "Put this notice away",

  // ---- "Call connection": the call's connection record
  record: {
    title: "Call connection",
    /** What the record is and is not, in short lines: behind the small "i" beside the title. */
    aboutLabel: "About this record",
    aboutService: "Approximate times, as the video service reported them.",
    aboutDevices: "Approximate times, as each person's own device reported them.",
    aboutMissing: "A missing report does not show that a connection worked.",
    /** (The founder, 24 December 2026. The words are the Privacy Policy's own: "cannot see or hear calls".) */
    aboutOnly: "This is only a connection check. We cannot see or hear your call.",
    /** There is no report of the call at all. */
    unknown: "No connection reports; quality unknown.",
    /** Over the table when it is not the trusted record. */
    sourceDevices: "Reported by the two devices.",
    /** A request about the connection whose saved record is older than a year. */
    gone: "The connection record saved with this request is no longer kept.",
    gradesTitle: "Connection quality",
    /** The table's columns. */
    excellent: "Excellent",
    good: "Good",
    poor: "Poor",
    lost: "Lost",
    notKnown: "Unknown",
    /** When a person was connected. `{name}`: the person's name. */
    noConnection: "{name}: the video service recorded no connection inside the call's time.",
    connectedUntil: "{name}: connected from <from></from> until <until></until>.",
    connectedOpen: "{name}: connected from <from></from>. The video service sent no message that this connection ended.",
    /** Why a connection ended, in words that do not say whose fault it was: said after "connected from … until …". */
    ended: {
      own_device: "The connection ended from the person's own device. This also happens when the app reconnects by itself after a stumble.",
      timed_out: "The video service reported that the connection timed out.",
      failed: "The video service reported that the connection failed.",
      removed: "The video service removed the person (the room was closed, or the call was stopped).",
      replaced: "The video service removed the person because they joined again from another tab or device.",
      no_reason: "The video service gave no reason.",
    },
  },
} as const;
export type RefundWords = typeof REFUND_WORDS;

/**
 * What a person relies on about a refund (the area "refund-terms"): who decides and until when, what happens to
 * the money while a request waits, the questions asked once more before an answer that cannot be changed, and the
 * app's own answer with its reason, its evidence and where the evidence comes from. **An area of its own, holding
 * only such sentences**: a round of translating can leave it out until a lawyer has read it. Nothing is written
 * down when a person reads or presses one of these: no version of them is recorded, and none is changed here.
 *
 * Only the server says them.
 */
export const REFUND_TERMS = {
  // ---- Who decides, and until when
  /** The customer's way to ask. With the second, the app may answer a clear case by itself (plans/77), so "decides" alone would not be true. */
  askIntro: "If something went wrong on this call, you can ask {host} for a refund until <until></until>. {host} decides.",
  askIntroAuto:
    'If something went wrong on this call, you can ask {host} for a refund until <until></until>. {host} decides. For a connection issue, if "Call connection" clearly shows that {host}\'s connection was bad, you get an automatic refund.',

  // ---- To the customer, while a request waits
  waitingFrozen:
    "Waiting for {host}'s answer. This month's membership payment is frozen because of a dispute at your bank. While it is frozen, nothing of that month moves, whatever the answer. An answer is carried out only if the dispute is decided in {app}'s favour.",
  waitingMemberBy:
    "Waiting for {host}'s answer. Nothing of your membership time is used for this call before <by></by> unless {host} answers sooner. If there is no answer by then, the time is used in full; {host} can still give time back afterwards.",
  waitingCardBy:
    "Waiting for {host}'s answer. Nothing is taken from your card before <by></by> unless {host} answers sooner. If there is no answer by then, the charge is taken in full; {host} can still refund you afterwards.",
  waitingMemberTaken: "Waiting for {host}'s answer. The membership time for this call has been used; {host} can still give time back.",
  waitingCardTaken: "Waiting for {host}'s answer. The money for this call has been taken; a refund is still possible.",

  // ---- To the host, over her answer
  answerFrozen:
    "This month's membership payment is frozen because of a dispute at the member's bank. While it is frozen, nothing of that month moves. You can answer now; your answer is carried out only if the dispute is decided in {app}'s favour.",
  answerMember: "Nothing has been used from the member's membership for this call yet.",
  answerMemberBy:
    "Nothing has been used from the member's membership for this call yet. If you answer before <by></by>, what you refund goes back to the member. After that the full amount is used, and you can still give time back.",
  /** A call paid by card: only until when (the founder, 24 December 2026). */
  answerBy: "Answer by <by></by>.",
  /** Said to the host only, after the sentence above: the founder, answering in her place, collects nothing. */
  collectAfter: "You can collect this call's money once you have answered.",
  /** Under the button, before and after the money was taken. */
  answerSmall: "An answer cannot be changed afterwards.",
  afterSmall: "A refund cannot be taken back afterwards.",
  /** Under the form with which she gives back, a member's time and a card's money. */
  giveBackHint:
    "This call was paid from the member's membership. What you give back is membership time again while they can still book from that month; after that, its money is paid back to their card. You can give back until your share is sent to you, and our fee is returned in the same proportion.",
  refundHint: "You can refund until your share is sent to you. Our fee is returned in the same proportion, so a full refund gives the customer everything back.",

  // ---- The questions the phone app asks once more, because none of these can be taken back
  sureAnswerTitle: "Send this answer?",
  /** One charge of the answer about to be sent BEFORE the money is taken: which charge, and what was chosen for it. */
  sureNoneCharged: "{label}: no refund ({amount} is charged).",
  sureNone: "{label}: no refund.",
  surePartialOf: "{label}: partial refund of {refund} ({charged} is charged).",
  surePartialMost: "{label}: partial refund: no more than {amount} is charged.",
  sureFull: "{label}: full refund.",
  /** One payment of the answer about to be sent AFTER the money was taken: what is given back of it. */
  afterNone: "{label}: no refund",
  afterPartial: "{label}: partial refund of {amount}",
  afterFull: "{label}: full refund of {amount}",
  sureDeclineTitle: "No refund?",
  sureDecline: "{customer} is told that there is no refund. An answer cannot be changed afterwards.",
  sureGiveBackTitle: "Give back?",
  sureRefundTitle: "Refund?",
  sureGiveBack: "Give {amount} back to the member? It cannot be taken back afterwards.",
  sureRefund: "Refund {amount} to the customer? A refund cannot be taken back afterwards.",

  // ---- The app's own answer (plans/77-bad-connection-refund.md): what was decided, the reason, the evidence,
  // where the evidence comes from, and how to have a person look at it.
  auto: {
    /** Over the notice, with the moment it was decided. */
    head: "{app}'s app answered this by itself on <when></when>:",
    /** On the screen after "End call now", in place of the rule for a call somebody ended. */
    afterEnd: "{app}'s app answered the refund request about this call by itself: this call is not charged. The reason is on the call's page.",
    /** To the customer: what was decided. A call paid by card, and a member's call. */
    decidedCard: `You will not be charged for this call. {app}'s app decided this by itself, from "Call connection".`,
    decidedMember: `No membership time is used for this call. {app}'s app decided this by itself, from "Call connection".`,
    /** To the host: the same. */
    decidedHost: `{customer} asked for a refund because of the connection, and {app}'s app has decided by itself, from "Call connection", that this call is not charged.`,
    reasonCustomer: "Reason: {host}'s connection was bad for a large part of the call.",
    reasonHost: "Reason: your connection was bad for a large part of the call.",
    /**
     * The evidence. `{together}`, `{bad}`: lengths of time ("5 minutes"). `{when}`: when the bad time was ("from
     * minute 2 to minute 4"). `{hostGrades}`, `{otherGrades}`: the grades ("poor", "good or excellent").
     */
    evidenceCustomerWhen: "The record: you were in the call together for {together}. For {bad} of that, {when}, {host}'s connection was {hostGrades} while yours was {otherGrades}.",
    evidenceCustomer: "The record: you were in the call together for {together}. For {bad} of that {host}'s connection was {hostGrades} while yours was {otherGrades}.",
    evidenceHostWhen: "The record: you were in the call together for {together}. For {bad} of that, {when}, your connection was {hostGrades} while {customer}'s was {otherGrades}.",
    evidenceHost: "The record: you were in the call together for {together}. For {bad} of that your connection was {hostGrades} while {customer}'s was {otherGrades}.",
    /** To a customer who ended the call herself: the rest of it is not hers to pay either. */
    endedEarlyCard: "You ended the call before the booked {minutes, plural, one {# minute was} other {# minutes were}} over. Because of {host}'s connection you are not charged for the rest either.",
    endedEarlyMember: "You ended the call before the booked {minutes, plural, one {# minute was} other {# minutes were}} over. No membership time is used for the rest either.",
    /** To the host, when the call was ended with "End call now". `{after}`: a length of time. */
    customerEnded: "{customer} ended the call after {after}. It was booked for {minutes, plural, one {# minute} other {# minutes}}.",
    hostEnded: "You ended the call after {after}. It was booked for {minutes, plural, one {# minute} other {# minutes}}.",
    /** Where the evidence comes from. */
    source: "These grades were given by the video service itself during the call. They did not come from either person's phone or browser.",
    /** How to have a person look at it. `{email}`: where to write. */
    writeCustomer: "If you think something about this is wrong, write to {email}. A person at {app} will look at it.",
    writeHost: "If you think this is wrong, write to {email} within 14 days and tell us why. A person at {app} will look at the record and answer you.",
    /** `{page}`: the name of the page of the connection check, as the Hosting page says it. */
    testConnection: 'You can test your connection before your next call on the page "{page}".',

    // The small things that stand inside the evidence.
    /** A length of time under a minute. (Whole minutes are the area "lengths".) */
    seconds: "{seconds, plural, one {# second} other {# seconds}}",
    /** Minutes and seconds: "2 minutes and 10 seconds". Both blanks are filled with the two sentences for them. */
    minutesAndSeconds: "{minutes} and {seconds}",
    /** When the bad time was, counted in minutes from the booked start of the call. Several are joined as a list ("… and …"). */
    atStart: "right at the start",
    around: "around minute {minute}",
    fromStart: "from the start to minute {until}",
    fromTo: "from minute {from} to minute {until}",
    /** More than four such times are not read out one by one. */
    manyTimes: "{first}, {second}, {third} and at {more, plural, one {# other time} other {# other times}}",
    /** A grade inside the evidence, and two of them. */
    poor: "poor",
    lost: "lost",
    good: "good",
    excellent: "excellent",
    gradesOr: "{first} or {second}",
  },
} as const;
export type RefundTerms = typeof REFUND_TERMS;
