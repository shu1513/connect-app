/**
 * What a membership's steps refuse with, as sentences of an area: "membership-refusals"
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4b). ONE area for both readings, a member's
 * and a host's: inviting, joining and resuming (./join.ts), stopping a renewal, "Cancel now", ending, and the
 * offers of less and of more time (./ending.ts), the price and the time a host may offer (./rules.ts), saving her
 * membership (./offers.ts), and the website's address that checks a month's payment.
 *
 * Each is thrown as a `MembershipError` made from its entry here and the values of its blanks, so that whoever
 * catches it says it in the reader's language (`refusalSaid`, src/words/said.ts; `refuseWith` at the phone apps'
 * door). An area of its own: only areas whose names end in "-refusals" are looked in for a refusal's sentence,
 * and the phone apps do not carry it.
 *
 * Not here, because a sentence stands once:
 *  - what a customer with a bank dispute is told (the area "booking-refusals", `stoppedSentence`);
 *  - "Confirm who you are before you offer a membership." (the area "id-check-refusals");
 *  - what cancelling within 14 days is refused with (the area "fourteen-days-refusals", ./fourteen-days-words.ts).
 * And not what only the founder or the helper reads (a `MoneyError` of a month or a card, the founder's form for
 * a request in writing): that stays a plain English text where it is thrown.
 *
 * Three of them name a length of time ("2 hours", "1 hour 30 minutes"). Its blank is filled with the English words
 * where the refusal is thrown, with the minutes kept beside them (`lengthFor`, ./rules.ts); whoever catches it has
 * the length written again in the reader's language before saying it (`membershipRefusedFor`, ./refused.ts).
 *
 * Sentences only. Imports nothing.
 */
export const MEMBERSHIP_REFUSALS = {
  // ---- For a member and a host alike.
  /** Someone else's membership and one that does not exist look the same. */
  notFound: "Membership not found.",
  /** The founder's switch for memberships does not cover this host. */
  notOpenNow: "Memberships are not open at the moment.",
  alreadyPaused: "This membership is already paused.",
  cannotCancelNow: "This membership cannot be cancelled at the moment.",
  /** "Keep my membership", or the host's "Undo", on a membership that is no longer running. */
  cannotSwitchBack: "This membership can no longer be switched back on. If it is paused, it can be resumed.",
  monthEnded: "The month has ended. A paused membership can be resumed.",
  /** An offer of less time or of more time that was answered, taken back, or whose month is over. */
  offerNotOpen: "This offer is no longer open.",

  // ---- Joining and resuming: what the invited person or the paused member reads.
  invitationNotOpen: "This invitation is no longer open.",
  /** Anything that stands in the way of a new promise between the two. It never says what. */
  notAvailable: "This membership is not available at the moment.",
  hostNotTakingCalls: "This host is not taking calls at the moment.",
  hostNotOffering: "This host is not offering a membership at the moment.",
  idNeeded: "This host only takes members who have confirmed their ID. Please confirm who you are on your account page.",
  /** The request's own id belongs to another membership, or its month is not there. */
  openAgain: "Please open the page again.",
  tickToJoin: "Please tick the box to agree before you join.",
  tickToResume: "Please tick the box to agree before you resume.",
  /** The page showed an older version of the sentences a person agrees to. */
  wordingChanged: "The wording of this page has changed since you opened it. Please read it again before you agree.",
  invitationRanOut: "This invitation has run out. Ask the host to invite you again.",
  endedNoResume: "This membership has ended. Coming back needs a new invitation from the host.",
  notPaused: "This membership is not paused.",
  stillSettling: "This membership is still being settled after its pause. Please try again in a few minutes.",
  hostChangedIt: "The host changed the membership while this page was open. Please look at it again before you resume.",
  termsChanged: "What you would come back with has changed since this page was opened. Please look at it again before you resume.",
  noRoomToResume: "The host's hours have no room for another member at the moment. Please try again later.",

  // ---- A member's own steps on a membership that runs.
  /** "Keep my membership" from an app that sends no amount, when the next month costs more than the last. */
  keepAmountUnseen: "The monthly amount of this membership has changed. Please update the app to keep it.",
  keepAmountChanged: "The monthly amount has changed since this page was opened. Look at it again. Nothing was changed.",
  noRoomToKeep: "The host's hours have no room for your next month, so the membership cannot be switched back on. It will be paused when this month ends, and you can resume it when there is room.",
  /** "Cancel now" for a month that is no longer the current one. */
  movedOnCancel: "Your membership has moved on to another month since this page was opened. Nothing was changed. Please look at it again.",
  alreadyTaken: "This month's payment has already been taken, so it can no longer be cancelled at no charge. You can still cancel at the end of the month.",
  beingTaken: "This month's payment is being taken at this moment. Please try again in a minute.",
  offerGone: "This offer cannot be accepted any more. Nothing was changed.",
  offerNotNow: "This offer cannot be accepted at the moment. Nothing was changed.",
  noRoomForMore: "There is no room for this much time any more. Nothing was changed.",
  /** "Accept" on an offer of more time whose monthly amount is higher than the button showed. */
  moreAmountChanged: "The amount has changed. Look at the offer again. Nothing was changed.",

  // ---- Inviting: what a host reads.
  renewalNotBack: "This person's renewal cannot be switched back on at the moment.",
  /** Anything that stands in the way on the other person's side. It never says what. */
  cannotBecomeMember: "This person cannot become a member at the moment.",
  hostNotReady: "Your host page must be approved and your payout account ready before you can have members.",
  youNotTakingCalls: "You are not taking calls at the moment, so nobody can become your member.",
  switchOnFirst: "Switch your membership on first.",
  personIdNeeded: "You only take calls from people who have confirmed their ID, and this person has not yet.",
  inviteYourself: "You cannot invite yourself.",
  inviteAfterCall: "You can invite people you have already had a call with.",
  pausedMember: "This person is a paused member. They can resume by themselves; no invitation is needed.",
  alreadyMember: "This person is already a member.",
  invitedTooOften: "You have invited this person {times, plural, one {# time} other {# times}} in the last 30 days. Please wait before inviting them again.",
  /** Her hours have no room for one more member. `need`: what a member needs a month, "2 hours". `free`: what is free, "1 hour 30 minutes". */
  noRoomToInvite: "Your weekly hours have no room for another member: a member needs {need} a month, and {free} is free. Add weekly hours first.",
  /** The few words she may send with an invitation (./invite-message.ts). Nothing was sent. */
  inviteMessageTooLong: "The invitation was not sent. Please keep your message under {max} characters.",
  inviteMessageNotAllowed: "The invitation was not sent. Your message has words that {app} does not allow. Please take them out and invite again.",
  /** The founder's switch "No messages between hosts and customers" is on: her own words do not go either. */
  inviteMessageOff: "The invitation was not sent. Messages are switched off for the moment. Please invite again without a message.",
  /** The few words she may send with her own "End membership" (./end-message.ts). Nothing was ended. */
  endMessageTooLong: "The membership was not ended. Please keep your message under {max} characters.",
  endMessageNotAllowed: "The membership was not ended. Your message has words that {app} does not allow. Please take them out and try again.",
  /** The founder's switch "No messages between hosts and customers" is on: her own words do not go either. */
  endMessageOff: "The membership was not ended. Messages are switched off for the moment. Please end it again without a message.",
  invitationNotFound: "Invitation not found.",
  invitationAnswered: "This invitation was already accepted, or is no longer open.",

  // ---- A host's steps on one member.
  /** The phone app's host screen showed a month, a pause or an offer that is no longer the one there. */
  movedOn: "This member's month has moved on since you looked. Nothing was changed. Please look again.",
  /** The host cannot undo the pause that follows a member's "No thanks" to less time. */
  noThanksStands: "This member said \"No thanks\" to the smaller time, and that stands. Their membership is paused when this month ends; they can resume it later.",
  noRoomForNextMonth: "Your weekly hours have no room for this member's next month.",
  noRoomForFullTime: "Your weekly hours have no room for this member's full time. Add hours first, or pause them after this month.",
  nextMonthStarting: "Their next month is being started right now. Please try again in a minute.",
  // Her button "Offer less time".
  lessAfterPayment: "Their payment did not go through. You can offer less time once it has.",
  lessOnlyStarted: "You can offer less time only to a member whose month has started.",
  lessNoNextMonth: "Their membership is set to pause when this month ends, so there is no next month to offer less time for.",
  lessAlreadyOffered: "You already offered this member less time.",
  /** A month the founder has to look at, one a bank disputes, a request to cancel within 14 days, or a member who cannot agree to a new amount. It never says which. */
  lessNotNow: "Less time cannot be offered to this member at the moment.",
  lessAfterMore: "You offered this member more time. Cancel that offer first.",
  lessOnlyAboveOwn: "Less time can be offered only to a member who has more than your membership's time.",
  // Her button "Offer more time".
  moreAfterPayment: "Their payment did not go through. You can offer more time once it has.",
  moreOnlyStarted: "You can offer more time only to a member whose month has started.",
  moreNoNextMonth: "Their membership is set to pause when this month ends, so there is no next month to offer more time for.",
  moreAfterLess: "You offered this member less time. Take that offer back first.",
  moreNotNow: "More time cannot be offered to this member at the moment.",
  moreAlreadyOffered: "You already offered this member more time. Cancel that offer first.",
  noRoomForThisMuch: "Your weekly hours have no room for this much time. Add hours first, or offer less.",

  // ---- The time a host offers one member: less, or more (./rules.ts, `lessTimeWhy` and `moreTimeWhy`).
  lessAtLeast: "Offer at least 30 minutes, in steps of 30 minutes.",
  lessThanNow: "The time you offer must be less than the member has now.",
  /** Never less than her membership's own time. `least`: that time, "2 hours". */
  lessNotBelowOwn: "Offer at least {least}: that is your membership's time.",
  /** With less time than her shortest call the member could book nothing. */
  shortestCallOffer: "Your shortest call is {minutes, plural, one {# minute} other {# minutes}}, so offer at least {minutes, plural, one {# minute} other {# minutes}}.",
  moreFromList: "Choose the time from the list: up to 100 hours, in steps of 30 minutes.",
  moreThanNow: "The time you offer must be more than the member has now.",
  /** `most`: the most one month may cost, "$400,000.00". */
  monthTooDearMore: "A month can cost up to {most}. Choose less time.",

  // ---- A host's own membership: its price and its time (./rules.ts, `offerWhy`), and saving it (./offers.ts).
  /** `price`: the app's lowest price for a paid call, "$1.00". */
  priceTooLow: "The member price must be at least {price} per hour.",
  callsFree: "A host whose calls are free cannot offer a membership.",
  priceAboveRegular: "The member price cannot be more than your regular price.",
  timeFromList: "Choose the time included from the list: from 30 minutes to 100 hours, in steps of 30 minutes.",
  /** `most`: the most one month may cost, "$400,000.00". */
  monthTooDear: "A month can cost up to {most}. Choose less time, or a lower member price.",
  shortestCall: "Your shortest call is {minutes, plural, one {# minute} other {# minutes}}, so a membership needs at least {minutes, plural, one {# minute} other {# minutes}} included.",
  noHostPage: "You do not have a host page yet.",
  nothingToSwitchOff: "There is no membership to switch off.",
  payoutsNotReady: "Your payout account must be ready before you can offer a membership.",
  pageNotApproved: "Your host page must be approved before you can offer a membership.",
  /** Her weekly hours offer less in four weeks than one member would get. `offered`: what her hours offer, "1 hour". `member`: what one member would get, "2 hours". */
  hoursTooFew: "Your weekly hours offer {offered} a month. That is less than the {member} one member would get. Add weekly hours, or choose less time.",
  /** The page was worked out from a state that is no longer the one there. */
  changedMeanwhile: "Something about your membership or your members changed while this page was open. Nothing was saved. Please look at it again.",

  // ---- The website's address that asks Stripe where a month's payment stands (src/app/api/memberships/[id]/sync).
  couldNotCheck: "Could not check the payment. Please try again.",
} as const;
export type MembershipRefusals = typeof MEMBERSHIP_REFUSALS;
