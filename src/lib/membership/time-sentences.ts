/**
 * Member time on the screens it shares with everything else, each sentence written whole
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4c): a host's page, the home page, the page of
 * a request, the page of a call, and the receipt after a call. Three areas:
 *
 * - "member-time" (`MEMBER_TIME_WORDS`): names, headings, buttons and lines that say how something stands;
 * - "member-time-terms" (`MEMBER_TIME_TERMS`): what a member is told about money and about cancelling, see there;
 * - "member-receipt" (`MEMBER_RECEIPT_WORDS`): the receipt of a call paid with member time.
 *
 * Sentences only, and nothing is imported: the functions that pick a sentence and fill its blanks stand beside the
 * screens' own (src/lib/booking/request-words.ts, src/lib/call-page/words.ts, src/lib/call-page/results-words.ts,
 * src/lib/profiles/host-page-words.ts, ./part-words.ts), handed these through `MemberTimeSaid` (./time-words.ts).
 * A sentence that names an exact moment has a mark where the moment stands ("<when></when>"): the reader's own
 * device writes it. Words to stress stand between "<b>" and "</b>". A blank for member time ("{time}") is filled
 * with a length as the area "lengths" writes it: "45 minutes", "2 hours".
 *
 * Membership sentences never go into the phone apps' own bundle: the apps are sent them by the server, filled in,
 * in the asker's language (src/lib/app-door/).
 *
 * A name inside these lists that is also a word the database keeps ("paying", "ran_out", "accepted") is only the
 * sentence's name: the code looks a sentence up by it and never shows it.
 */

export const MEMBER_TIME_WORDS = {
  // ---- A host's page, for someone with a membership with her.
  /** The heading of the box. */
  pageTitle: "My membership",
  /** `{time}`: the member time that is left, "45 minutes". */
  pageLeft: "<b>{time} left</b>, until <when></when>. Your price is {price} per 15 minutes.",
  /** Where a membership stands that is not (or not yet) running: by the status the database keeps. */
  state: {
    joining: "You are at the card step: you are a member once your card is entered.",
    unpaid: "Your monthly payment did not go through. Until it does you have no member time.",
    paused: "Your membership is paused. It costs nothing and gives no member time.",
  },
  /**
   * The way from her page to the viewer's own membership: what waits there. `see`: only that it can be looked at.
   * (For a month that was not paid it is "Pay now", which stands once, in the area "membership".)
   */
  link: {
    joining: "Go to the card step",
    paused: "See my membership, or resume it",
    active: "Manage membership",
    see: "See my membership",
  },
  noTimes: "There are no open times for this length before your month ends. Please look again later.",
  tooLittle: "The time you have left does not cover a call with {host}. You can still ask for one the ordinary way below, at the regular price.",
  /** Said of a marked time on a member's calendar: one her general hours do not offer. */
  membersOnlyTime: "A time for members only",
  /** What a screen reader says for "Reserve" on a member's calendar in the phone apps. */
  reserveWith: "Reserve with your membership",

  // ---- A call with member time and the rest by card (plans/169).
  /** The offer, in the member's own box: "15 minutes: your 10 member minutes + $6.67". */
  partOffer: "{length, plural, one {# minute} other {# minutes}}: your {minutes, plural, one {# member minute} other {# member minutes}} + {amount}",
  /** The price of such a request or call: "10 min member time + $6.67". */
  partPrice: "{minutes, plural, one {# min member time} other {# min member time}} + {amount}",
  /** What a charge of such a call is called where each charge is answered on its own (the refund form). */
  partChargeMember: "The {minutes, plural, one {# minute} other {# minutes}} of member time",
  partChargeCard: "The {minutes, plural, one {# minute} other {# minutes}} paid by card",

  // ---- The home page.
  homeTitle: "My member time",
  /** One row of that box. `{time}`: the member time that is left, "45 minutes". */
  homeLeft: "<b>{time}</b> left until <when></when>",
  /** The row's link to her page. */
  homeBook: "Book",
  /** In "My requests": a member's first booking of the month, while the month's payment goes through. */
  homePaying: "This month's payment is being taken",
  /** The same on the calendar, in the row and the box of the booking. */
  ownLinePaying: "My request: this month's payment is being taken; open it to finish the booking",
  /** What a screen reader is told for its block. */
  ownSaidPaying: "{day}, {time}, I asked {name} for a call, this month's payment is being taken; open it to finish the booking",

  // ---- The page of a member's booking (the page of a request).
  requestTitle: "Your call with {name}",
  requestTitleHost: "Call with {name}",
  /** Where a member's booking stands, for the member: by the stage the database keeps. */
  stage: {
    paying: "We are taking this month's payment. Your call is booked as soon as that is done.",
    accepted: "Booked with your membership.",
    ran_out: "This call was not booked.",
    cancelled: "This call was cancelled.",
  },
  /** The same for its host. */
  hostStage: {
    accepted: "Booked by a member of yours. There is nothing for you to accept.",
    cancelled: "This call was cancelled.",
  },
  /** A request with member time whose member time was gone at her yes (plans/169, rule 7). */
  timeGone: "Your member time for this request was no longer there.",
  timeGoneHost: "This request could no longer be accepted.",
  /** After the reason a booking that was not made keeps: "… No membership time was used for it." */
  nothingUsed: "No membership time was used for it.",
  /** The price line of a member's booking: its label and its words. */
  paidLabel: "Paid from the membership",
  paidWords: "{minutes, plural, one {# minute} other {# minutes}} of membership time ({amount})",

  // ---- The page of a call, in the line under its title: how the call is paid for.
  callPartUpTo: "{minutes, plural, one {# min member time} other {# min member time}} + up to {upTo}",
  callFromYours: "paid from your membership, up to {upTo}",
  callFromCustomers: "paid from the customer's membership, up to {upTo}",

  /** Two whole sentences, one after the other. */
  two: "{first} {second}",
} as const;
export type MemberTimeWords = typeof MEMBER_TIME_WORDS;

/**
 * What a member is told about money and about cancelling where member time stands on a shared screen: what a call
 * with member time costs and what is charged beside it, what cancelling it does and did, that a month's amount is
 * only held, what an invitation costs before joining, and what becomes of time that is not used. An area of its
 * own, whose name ends in "-terms": a round of translating can leave it out until a lawyer has read it. Only the
 * server says it.
 */
export const MEMBER_TIME_TERMS = {
  // ---- A host's page.
  /** Under the invitation's heading. */
  inviteWhat: "A fixed amount each month, as talk time with {host} at a lower price. The invitation is open until <when></when>. Nothing is charged unless you join.",
  heldFirst: "This month's {amount} is only held on your card so far. It is taken when you make your first booking of the month.",
  /** The same where the phone apps may not take a month's money. */
  heldNotInApp: "This month's {amount} is only held on your card so far. A call cannot be booked with it in the app yet.",
  /** For a member of a host who is not taking calls (plans/155, rule 6a). */
  unusedBack: "Membership time you have not used by <when></when> goes back to your card.",

  // ---- The page of a call with member time and the rest by card: two of the points before the card is confirmed.
  partCosts: "This call costs {per15} per 15 minutes, up to <b>{price}</b> by card. {minutes, plural, one {# minute of it is from your member time.} other {# minutes of it are from your member time.}}",
  partLateAlso: "A late cancellation also uses your {minutes, plural, one {# minute} other {# minutes}} of member time.",

  // ---- What cancelling right now would mean, said above the button.
  // A call with member time and the rest by card: both parts follow the one rule.
  partCancelFree: "Cancelling now is free. Nothing is charged, and the member time booked for this call is given back.",
  // (The verb stands inside the counted choice: one minute "is used", more "are used".)
  partCancelLate: "Cancelling now is past the free period: the full {price} is charged, and the {minutes, plural, one {# minute of member time booked for this call is used} other {# minutes of member time booked for this call are used}}. The host may choose to refund you.",
  // A member's call.
  cancelFree: "Cancelling now is free. The membership time booked for this call is given back.",
  cancelLate: "Cancelling now is past the free period: all the membership time booked for this call ({price}) is used. The host may choose to give time back.",
  // A member's call of a month whose payment is disputed at the bank: nothing of it moves while that lasts.
  cancelFreeFrozen: "Cancelling now is free. This month's membership payment is frozen because of a dispute at the bank, so the time set aside for this call stays where it is while that lasts. If the month is freed again, the time booked for this call is given back.",
  cancelLateFrozen: "Cancelling now is past the free period. This month's membership payment is frozen because of a dispute at the bank, so the time set aside for this call stays where it is while that lasts. If the month is freed again, all the membership time booked for this call ({price}) is used. The host may choose to give time back.",

  // ---- What is said after a member's call was cancelled: what became of the membership time. In time, and late.
  cancelled: {
    plain: "The call was cancelled.",
    kept: "The call was cancelled. This month's membership payment is frozen because of a dispute at the bank, so the time set aside for this call stays where it is while that lasts.",
    used: "The call was cancelled, so all the membership time booked for it is used.",
    back: "The call was cancelled. The time booked for it is back in the membership.",
    toCard: "The call was cancelled. What was set aside for it from the membership will be paid back to the card.",
  },
  cancelledLate: {
    plain: "The call was cancelled after the free period.",
    kept: "The call was cancelled after the free period. This month's membership payment is frozen because of a dispute at the bank, so the time set aside for this call stays where it is while that lasts.",
    used: "The call was cancelled after the free period, so all the membership time booked for it is used.",
    back: "The call was cancelled after the free period. The time booked for it is back in the membership.",
    toCard: "The call was cancelled after the free period. What was set aside for it from the membership will be paid back to the card.",
  },
} as const;
export type MemberTimeTerms = typeof MEMBER_TIME_TERMS;

/**
 * The receipt of a call paid with member time, for the member and for the host (the founder's own view of it stays
 * English). Where an amount went has one sentence for each place: back into the membership as time, to the card, to
 * the person another way, closed with nothing paid, or on its way to the card; "your card" for the member, "the
 * member's card" for the host.
 */
export const MEMBER_RECEIPT_WORDS = {
  // ---- The one line about the call's money.
  line: {
    timeReturned: "Membership time returned",
    noTimeUsed: "No membership time used",
    /** For the host, on a member call of a month that was charged in her own name (plans/78, part 5). */
    ownMonth: "Part of the member's month",
    ownMonthMore: "Part of the member's month · More pending",
    earnedOwnMonth: "You earned {amount} · Part of the member's month",
    earnedOwnMonthMore: "You earned {amount} · Part of the member's month · More pending",
  },

  // ---- The heading of one payment.
  title: "Paid from the membership",
  titleMoreFromMembership: "Payment for {minutes, plural, one {# more minute} other {# more minutes}}, from the membership",
  titleMoreByCard: "Payment for {minutes, plural, one {# more minute} other {# more minutes}}, by card",

  // ---- What was set aside or used, in one sentence.
  /** Before the sentence of a report that someone else took the call. */
  setAside: "{amount} of membership time is set aside.",
  setAsideReview: "{amount} of membership time is set aside. This call's record needs review, so nothing is used until the review is decided.",
  setAsideCall: "{amount} of membership time is set aside for this call. What is used is worked out after the call.",
  setAsideExtra: "{amount} of membership time is set aside for this extra time. What is used is worked out after the call.",
  nothingUsedCall: "Nothing was used from the membership for this call.",
  nothingUsedExtra: "Nothing was used from the membership for this extra time.",
  nothingUsedPart: "Nothing was used from the membership for this part of the call.",
  /** After "Nothing was used …": where what was set aside went. */
  setAsideWent: {
    asTime: "The {amount} set aside was returned to the membership as time.",
    toYourCard: "The {amount} set aside was paid back to your card.",
    toMembersCard: "The {amount} set aside was paid back to the member's card.",
    anotherWayYou: "The {amount} set aside was paid back to you another way, because it could not go to your card.",
    anotherWayMember: "The {amount} set aside was paid back to the member another way, because it could not go to the member's card.",
    notOwed: "The {amount} set aside was closed with nothing paid, because it is not owed any more.",
    beingPaidYou: "The {amount} set aside is being paid back to your card.",
    beingPaidMember: "The {amount} set aside is being paid back to the member's card.",
  },
  usedLoweredByApp: "Used {charged} of {record} from the membership, lowered by {app}.",
  usedLoweredByHost: "Used {charged} of {record} from the membership, lowered by the host.",
  usedOfSetAside: "Used {charged} of the {booked} set aside from the membership.",

  // ---- While the time is still to be used: what the record gives now and when it is used.
  toBe: "To be used from the membership: <b>{amount}</b>, on <when></when>. Nothing is used before then, and what is not used comes back.",
  toBeNothing: "To be used from the membership: <b>nothing</b>, on <when></when>. Nothing is used before then, and what is not used comes back.",
  toBeAsked: "To be used from the membership: <b>{amount}</b>, at the latest on <when></when>, or sooner when the host answers the refund request (the amount can then be lower).",
  toBeNothingAsked: "To be used from the membership: <b>nothing</b>, at the latest on <when></when>, or sooner when the host answers the refund request (the amount can then be lower).",
  toBeDecided: "To be used from the membership: <b>{amount}</b>. The answer to the refund request is being applied.",
  toBeNothingDecided: "To be used from the membership: <b>nothing</b>. The answer to the refund request is being applied.",
  toBeNoDay: "To be used from the membership: <b>{amount}</b>.",
  toBeNothingNoDay: "To be used from the membership: <b>nothing</b>.",

  // ---- The figures of a payment that was used.
  /** Beside "Why this amount". */
  whyLateCancel: "Cancelled after the free period: all the time booked",
  notUsedLabel: "Not used",
  /** Beside "Not used": the amount, and where it went. */
  notUsed: {
    asTime: "{amount}: it was returned to the membership as time",
    toYourCard: "{amount}: it was paid back to your card",
    toMembersCard: "{amount}: it was paid back to the member's card",
    anotherWayYou: "{amount}: it was paid back to you another way, because it could not go to your card",
    anotherWayMember: "{amount}: it was paid back to the member another way, because it could not go to the member's card",
    notOwed: "{amount}: it was closed with nothing paid, because it is not owed any more",
    beingPaidYou: "{amount}: it is being paid back to your card",
    beingPaidMember: "{amount}: it is being paid back to the member's card",
  },
  givenBackLabel: "Given back afterwards",
  paidLabel: "Paid from the membership",
  /** For the host, beside "My share", on a member call of a month that was charged in her own name (plans/78, part 5). */
  partOfOwnMonth: "Part of the member's month. That month is one earning, with one fee: see \"A member's month\" under \"My earnings\".",
  /** Beside "Payout", while the month's payment is disputed. */
  payoutHeldBack: "Held back while the month's payment is disputed",

  // ---- A warning under the figures.
  monthFrozen: "The membership payment of this month is frozen because of a dispute at the member's bank. While it is frozen, nothing of that month moves: nothing is used, given back, paid back or collected.",

  // ---- Time given back afterwards, one line for each time: by whom, and where it went.
  refundByApp: {
    asTime: "{amount} given back by {app}: returned to the membership as time",
    toYourCard: "{amount} given back by {app}: paid back to your card",
    toMembersCard: "{amount} given back by {app}: paid back to the member's card",
    anotherWayYou: "{amount} given back by {app}: paid back to you another way, because it could not go to your card",
    anotherWayMember: "{amount} given back by {app}: paid back to the member another way, because it could not go to the member's card",
    notOwed: "{amount} given back by {app}: closed with nothing paid, because it is not owed any more",
    beingPaidYou: "{amount} given back by {app}: being paid back to your card",
    beingPaidMember: "{amount} given back by {app}: being paid back to the member's card",
  },
  refundByHost: {
    asTime: "{amount} given back by the host: returned to the membership as time",
    toYourCard: "{amount} given back by the host: paid back to your card",
    toMembersCard: "{amount} given back by the host: paid back to the member's card",
    anotherWayYou: "{amount} given back by the host: paid back to you another way, because it could not go to your card",
    anotherWayMember: "{amount} given back by the host: paid back to the member another way, because it could not go to the member's card",
    notOwed: "{amount} given back by the host: closed with nothing paid, because it is not owed any more",
    beingPaidYou: "{amount} given back by the host: being paid back to your card",
    beingPaidMember: "{amount} given back by the host: being paid back to the member's card",
  },
} as const;
export type MemberReceiptWords = typeof MEMBER_RECEIPT_WORDS;
