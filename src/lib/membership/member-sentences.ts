/**
 * The sentences a member reads about their own membership, each written whole
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4b2): the membership's page, the invitation,
 * the card step, resuming, paying a month that did not go through, and the phone app's screens of the same. Four
 * areas:
 *
 * - "membership" (`MEMBERSHIP_WORDS`): names, headings, buttons, where a membership stands, and what is said when
 *   something went wrong;
 * - "member-terms" (`MEMBER_TERMS`): what a member is told about money and about cancelling, see there;
 * - "membership-web" (`MEMBERSHIP_WEB_WORDS`): what only the website's pages say. The door for the phone apps
 *   never reads it;
 * - "member-refusals" (`MEMBER_REFUSALS`): what a member's own step is refused with.
 *
 * Sentences only, and nothing is imported: the functions that pick a sentence and fill its blanks are in
 * ./member-words.ts (`memberSaid`). A sentence that names an exact moment has a mark where the moment stands
 * ("<when></when>"): the reader's own device writes it. Words to stress stand between "<b>" and "</b>". A blank
 * for member time ("{time}") is filled with a length as the area "lengths" writes it: "2 hours 30 minutes".
 *
 * Not here: the sentences a person agrees to before joining (wording.ts) and what cancelling within 14 days
 * answers (fourteen-days.ts), which are piece 4b1's; what a member reads before booking from their membership's
 * time (./book-sentences.ts), which is piece 4c's; and seven sentences that stand in other
 * areas already and are read from there: "Not now" and "My memberships" (the area "app"), "Not yet"
 * ("host-profile"), "Check again", "Your card could not be held. Please try another card." and "Something went
 * wrong. Nothing was changed. Please try again." ("call"), and, on the website's page only, "Go to the card step"
 * ("tip").
 *
 * A name inside these lists that is also a word the database keeps ("account", "host_calls", "cancel_now") is
 * only the sentence's name: the code looks a sentence up by it and never shows it.
 */
import { ENGLISH } from "@/lib/home/languages";

export const MEMBERSHIP_WORDS = {
  // ---- What it is called.
  /** The website's heading. */
  title: "My membership with {host}",
  /** The phone app's name for it, wherever the app names a membership: what it is, and no benefit beside it. */
  appName: "Membership: monthly talk time with {host}",
  /** Where the host can no longer be named as this member may see her. */
  yourHost: "your host",

  // ---- An invitation, on the membership's own page.
  invitedOpen: "{host} has invited you. The invitation is open until <when></when>.",
  seeInvitation: "See the invitation",
  /** The two buttons of an invitation's box (the founder, 30 December 2026: "do 'Accept' and 'Decline'"). "Accept" opens the page with the terms and "Join"; "Decline" ends the invitation. */
  acceptInvitation: "Accept",
  declineInvitation: "Decline",

  // ---- A month that has started.
  /** `{time}`: the member time that is left, "2 hours". */
  timeLeft: "<b>{time} left this month</b>, until <when></when>.",
  cannotBook: "No new bookings can be made at the moment, because {host}'s page is being checked. Your membership, your time and your receipts stay as they are.",
  book: "Book a call with my membership",

  // ---- Whether it renews: the two headings, and the buttons.
  nextTitle: "My next payment",
  notRenewingTitle: "It does not renew",
  keepButton: "Keep my membership",
  cancelTitle: "Cancel membership",
  cancelAtEnd: "Cancel at the end of the month",
  fourteenButton: "Cancel within 14 days",

  // ---- Paused: why, as one whole sentence for each reason the database keeps, then what follows it.
  paused: "Paused.",
  pausedWhy: {
    // Never which of the two, and never why that account was paused.
    account: "Paused, because one of the two accounts was paused.",
    // Never why she is not taking calls (plans/99-host-misses-calls.md, rule 12).
    host_calls: "Paused, because the host is not taking calls at the moment.",
    payment: "Paused, because the monthly payment did not go through.",
    cancel_now: "Paused, because you cancelled it.",
    member: "Paused, because you cancelled it, and the month you paid for has ended.",
    host: "Paused, because the host paused it.",
    // Said as what happened, not as how things stand now: the membership may be on again by the time this is read.
    offer_off: "Paused, because the host switched the membership off.",
    switch: "Paused, because memberships are not being renewed at the moment.",
    // The founder's words (29 December 2026): short, and by her name.
    no_room: "Paused because of {host}'s availability.",
    offer: "Paused, because the offer of less time was not accepted.",
    hold_lost: "Paused, because your bank released the hold on your card before the payment was taken.",
    card_step: "Paused, because the card step was not finished in time.",
  },
  /** Paused because the host was not taking calls, and she is taking calls again by now. */
  pausedCallsOver: "Paused, because {host} was not taking calls for a while.",
  /** What she wrote to a member she chose to pause when her hours were short (plans/191, rule 2), under the sentence that says why. */
  pausedNote: "{host}'s message: “{text}”",
  /** After the sentence that says why, where there is more to say: when resuming is possible, or that she is not taking calls. (`pausedCanBook` is said in emails only.) */
  pausedUntilPauseOver: "You can resume once that pause is over; we write to you then.",
  pausedUntilCalls: "You can resume once {host} takes calls again; we write to you then.",
  pausedCanBook: "You can still book {host} like any customer.",
  pausedNotTaking: "{host} is not taking calls at the moment.",
  pausedCallsAgain: "{host} is taking calls again.",
  resumeButton: "Resume membership",
  cannotResume: "It cannot be resumed at the moment.",

  // ---- A host's offer of less time, and of more time (plans/133).
  offerLinkOver: "The offer of less time that this link was for is no longer open: it was answered, taken back, or its time ran out. This page shows how your membership stands now.",
  offerTitle: "{host} offers you less time",
  moreTitle: "{host} offers you more time",
  /** The answer "no" to either offer. */
  noThanks: "No thanks",
  /** What "Accept" asks once more for more time: the button that says yes. */
  moreYes: "Yes, accept",

  // ---- The monthly receipts: their heading, and the head of one month.
  receiptsTitle: "Monthly receipts",
  receiptHead: "Month {number}",
  receiptHeadDays: "Month {number}: <from></from> to <to></to>",

  // ---- The invitation's own page.
  /**
   * The founder, 30 December 2026 (plans/195-invite-with-a-message.md): no "inner circle" any more ("I don't like the
   * word"), and "personally" stands here, once. Written without "her" or "his": the app does not know which a host is.
   */
  inviteTitle: "{host} personally invited you to become a member",
  inviteRanOutTitle: "This invitation has run out",
  join: "Join",

  // ---- The card step of a first month.
  cardTitle: "Your membership with {host}: your card",
  /** The website's sentence where its card form cannot be drawn. */
  cardNotReached: "We could not reach the payment service just now, so the card form cannot be shown. Nothing was charged. Please reload this page in a moment.",
  cardNotReady: "One moment: your payment is not ready for your card yet, or it is already being looked at.",
  cardContinue: "Continue to the card step",

  // ---- Resuming.
  resumeTitle: "Resume my membership with {host}",
  resumePaused: "Your membership is paused. It costs nothing and gives no member time.",
  resumeNotOffered: "{host} is not offering a membership at the moment, so yours cannot be resumed now. It stays paused, and you can still book {host} like any customer.",
  resumeNotTakingCalls: "{host} is not taking calls at the moment, so your membership cannot be resumed now. It stays paused and costs nothing.",
  /** The email is promised only to a membership that was paused for this reason: only those are written to. */
  resumeNotTakingCallsWrite: "{host} is not taking calls at the moment, so your membership cannot be resumed now. It stays paused and costs nothing. We write to you when {host} takes calls again.",

  // ---- Paying a month that did not go through.
  payTitle: "Pay for my membership",
  nothingToPayPaused: "There is nothing to pay here at the moment. Your membership is paused; nothing is charged while it is paused, and you can resume it from its page.",
  nothingToPayEnded: "There is nothing to pay here at the moment. This membership has ended.",
  nothingToPay: "There is nothing to pay here at the moment. Your membership's page shows how it stands.",
  payNowButton: "Pay now",
  payNowSmall: "The next step asks for your card.",
  paid: "Your payment went through. Your membership time is there to book.",

  // ---- What a person is told after a step that did nothing.
  nothingToPayNow: "There is nothing to pay at the moment. This page shows how your payment stands.",
  wrongNothingCharged: "Something went wrong. Nothing was charged. Please try again.",

  // ---- Only the phone app says these.
  /**
   * The app asks once more before a step that cannot be taken back: the question's heading. What the step does is
   * said in the website's own sentence beside that button.
   */
  sureCancelNowTitle: "Cancel now?",
  sureCancelTitle: "Cancel your membership?",
  sureFourteenTitle: "Cancel within 14 days?",
  sureAcceptTitle: "Accept the smaller time?",
  sureAcceptMoreTitle: "Accept more time?",
  sureDeclineTitle: "Say \"No thanks\"?",
  /** What becomes of a step cannot be told just now: never said as done, never as refused. */
  notKnown: "We could not confirm what happened. Look again to see how your membership stands before you try again.",
  lookAgain: "Look again",
  /** Stripe's card sheet was closed, and the month is still not held. */
  sheetGivenUp: "You closed the card form before the payment was made. Nothing was held or charged.",
  sheetNotConfirmed: "The payment could not be confirmed yet. Please look again in a moment.",
  /** The app's list of a person's memberships, while it is empty. (Its title is the app's own "My memberships".) */
  listEmpty: "You have no membership.",
  /** One line of that list: where a membership stands, in a few words. */
  standing: {
    invited: "Invited",
    joining: "At the card step",
    unpaid: "The monthly payment did not go through",
    paused: "Paused",
    ended: "Ended",
    stopped: "Cancelled: it does not renew",
    running: "Running",
  },
} as const;
export type MembershipWords = typeof MEMBERSHIP_WORDS;

/**
 * What a member is told about money and about cancelling (the area "member-terms"): what is charged, held, taken
 * or paid back and when; whether and when the membership renews; and what each way of cancelling, keeping,
 * answering an offer, resuming and paying does. A member presses a button on these sentences, or relies on them,
 * so they are **an area of their own, holding only such sentences**: a round of translating can leave it out until
 * a lawyer has read it. No version of these sentences is recorded anywhere, and none is changed here. (The
 * sentences a person agrees to when joining, with their version, are wording.ts's.)
 *
 * Only the server says them; the phone apps are sent each one filled in.
 */
export const MEMBER_TERMS = {
  // ---- An invitation.
  /** The box that shows an invitation once, on the website and in the app (plans/124-invite-after-a-call.md). */
  /** The founder's sentence, 30 December 2026, made one ("personally" stands in the title): plans/195-invite-with-a-message.md. */
  popWhat: "The membership is {amount} a month for {time} of talk time, and your bookings do not need approval. This invitation is open until <when></when>.",
  /**
   * The same where a member's time costs less than the host's regular price: the founder's sentence, word for word
   * (30 December 2026). The host is named in the title above it, so neither sentence names her again.
   */
  popWhatCheaper: "The membership is {amount} a month for {time} of talk time ({percent}% off the regular price), and your bookings do not need approval. This invitation is open until <when></when>.",
  invitationOver: "The invitation has run out. You are not a member, and nothing was charged.",
  /** The one line over the invitation's card (the founder, 30 December 2026: that "is sufficient"; plans/194, part 4). */
  inviteWhatOpen: "This invitation is open until <when></when>.",
  inviteRanOut: "An invitation is open for 24 hours. Nothing was charged. If you would still like to join, ask {host} to invite you again.",
  joinSmall: "The next page asks for your card. Nothing is held before that.",

  // ---- What the membership is, beside the sentences a person agrees to (wording.ts).
  /** The heading of the invitation's card (the founder, 30 December 2026: "talk time", and with her name). */
  terms: "{amount} a month for {time} of talk time with {host}",
  /** Under it, the founder's words (30 December 2026). `{percent}`: a whole number, rounded down, so it never promises more than is true. */
  termsOff: "{percent}% off {host}'s regular price and you do not need approval to book calls with {host}.",
  /** The same where her member price is her regular price, or the percentage rounds down to nothing. */
  termsNoOff: "You do not need approval to book calls with {host}.",

  // ---- At the card step.
  joining: "You are at the card step: you are not a member until your card is entered and the first month is held on it.",
  cardWhat: "<b>{amount} a month for {time}</b> of talk time with {host}. Enter your card: the first month's amount is then held on it, and your membership starts at that moment.",
  /** The same once the time for the card step is over. */
  cardWhatOver: "<b>{amount} a month for {time}</b> of talk time with {host}.",
  cardOver:
    "The time for the card step is over. We are checking with the bank what became of your payment. If your card was held in time, your membership has started and this page shows it in a moment. If not, you are not a member and nothing is charged; a hold your bank may show is let go, though it can still be shown for a few days. You can then start again from your invitation, or from \"My account\" if you were a member before.",
  cardOpenUntil: "This step is open until <when></when>. After that your place is given up and nothing is charged.",
  cardButton: "Hold {amount} and start my membership",
  cardSmall: "The amount is only held now. It is taken when you make your first booking of the month, or after 72 hours, whichever comes first. Your card is kept for the monthly payment.",

  // ---- A month that has started.
  troubled: "There is a problem with this month's payment, and we are looking into it. Until it is settled, this month's time cannot be booked. You do not need to do anything; we will write to you. The month runs until <when></when>.",
  frozen: "This month is frozen, because its payment is disputed with your bank. Until that is settled its time cannot be booked, used or paid back.",
  held: "This month's {amount} is <b>held on your card, not yet taken</b>. It is taken when you make your first booking of the month.",
  /** The same with the moment the hold is taken at the latest. */
  heldUntil: "This month's {amount} is <b>held on your card, not yet taken</b>. It is taken when you make your first booking of the month, or on <when></when>, whichever comes first.",
  /** The host is paused for missed calls (plans/99-host-misses-calls.md). Never why. */
  hostNotTakingCalls: "<b>{host} is not taking calls at the moment</b>, so you cannot book for now. If {host} takes calls again before <when></when>, you can use your time as before. Whatever you have not used by then goes back to your card.",
  /** She takes calls again, in a month in which she was paused: what is not used still goes back. */
  unusedGoesBack: "{host} was not taking calls for part of this month. So whatever you have not used by <when></when> goes back to your card.",

  // ---- Whether it renews.
  noNextWhileNotTaking: "No new month is charged while {host} is not taking calls. If that is still so when this month ends, your membership is paused then, and you can resume once {host} takes calls again.",
  notRenewing: "Memberships are not being renewed at the moment. If that is still so when this month ends, yours is paused then and nothing is charged.",
  renewsIfAccepted: "Your membership renews on that day only if you accept the smaller time {host} offered (below). Otherwise it is paused then.",
  /** Under the heading "My next payment": how much, and the day this month ends (the founder, 30 December 2026: "is fine"). */
  nextPayment: "{amount} on <when></when>.",
  /** The stressed words and the day belong together: the website writes both strong. */
  youCancelled: "You cancelled. Your membership <b>ends on</b> <when></when> and is then paused. Until then nothing changes: your bookings stay, and the time you have left can still be booked and used. No new month is charged.",
  offerSwitchedOff: "{host} switched the membership off during this month, so it does not renew. Once it is on again, \"Keep my membership\" brings your renewal back.",
  /**
   * In its place for a member whose price is in another money than {host}'s membership of today (plans/182, part
   * 14): "Keep my membership" never comes back for them, so only why it does not renew is said.
   */
  offerSwitchedOffAnew: "{host} switched the membership off during this month, so it does not renew.",
  saidNo: "You said \"No thanks\" to the smaller time {host} offered, so your membership is paused when this month ends. You can resume it later when there is room.",
  hostPaused: "{host} has paused your membership after this month. Only {host} can take that back. You can resume by yourself afterwards, when there is room.",

  // ---- "Keep my membership".
  keepClosedNoOffer: "\"Keep my membership\" is not open at the moment, because {host} is not offering a membership right now. If that changes before this month ends, the button is here again. Otherwise your membership is paused then, and you can resume it later.",
  keepClosedNotRenewing: "\"Keep my membership\" is not open at the moment, because memberships are not being renewed at the moment. If that changes before this month ends, the button is here again. Otherwise your membership is paused then, and you can resume it later.",
  keepNothingCharged: "Nothing is charged at that moment.",
  keepOwnOnly: "It takes back your own cancelling only: your membership stays set to pause when this month ends, for the reason above.",
  /** Beside `keepOwnOnly`, where a next month would cost more than this one (the member accepted more time): the amount the button stands for is said, plans/133. */
  keepWouldCost: "A next month would cost {amount} for {time}.",
  keepNext: "Your next payment would be {amount} for {time}, on <when></when>. It needs room in {host}'s hours for your next month.",

  // ---- Cancelling.
  cancelIntro: "If you cancel and come back later, you get {host}'s membership rate at that time.",
  cancelNow: "Cancel now, nothing is charged",
  cancelAtEndWhat: "\"Cancel at the end of the month\" stops the renewal. Until <when></when> nothing changes; that day your membership is paused.",
  /** The same while this month's amount is only held so far. */
  cancelAtEndWhatHeld: "\"Cancel at the end of the month\" stops the renewal. Until <when></when> nothing changes; that day your membership is paused. The amount held for this month is still taken: the month is yours.",
  cancelNowWhat: "\"Cancel now\" lets the hold on your card go and pauses your membership today. Nothing is charged for this month. It is offered until <when></when>, and only while nothing has been booked from this month.",

  // ---- "Cancel within 14 days": a new membership, in its first 14 days (the rules are in fourteen-days.ts).
  /** How the explanation beside the button begins: until the end of which day. `{day}`: the day as a person writes it, "Jan 5, 2027"; "(UTC)" stays, because that is the calendar the day is counted in. */
  fourteenFor: "\"Cancel within 14 days\" is for a new membership, until the end of {day} (UTC).",
  /** With a request on record that is not finished: the member's own press. `{day}`: the day the request counts from, as the record has it, "2026-12-05". */
  fourteenPressed: "You pressed \"Cancel within 14 days\" on {day} (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again here.",
  /** The same for a request that reached us in writing. */
  fourteenWritten: "Your request to cancel within 14 days reached us on {day} (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again here.",
  /** The rest of the explanation: what the button does, while this month's amount is only held on the card so far. */
  fourteenWhatHeld:
    "It <b>ends your membership at once, for good</b>: to come back you would need a new invitation from {host}. If this month's amount is still only held on your card at that moment, it is let go and nothing is charged; if it has been taken by then, what you have not used goes back to your card. Calls you have booked from your membership that are still to come are cancelled; one that has already begun is worked out as usual.",
  /** The same once the amount was taken. */
  fourteenWhatTaken:
    "It <b>ends your membership at once, for good</b>: to come back you would need a new invitation from {host}. What you paid for this month goes back to your card, except for time you have used and for a call you cancelled late or missed that was already charged; those stay paid for at the member price. Calls you have booked from your membership that are still to come are cancelled; one that has already begun is worked out as usual.",
  /** A request on record that a rule stops for now: the rule's own sentence (fourteen-days.ts) follows this one. No button is shown with it. */
  fourteenBlockedPressed: "You pressed \"Cancel within 14 days\" on {day} (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it.",
  fourteenBlockedWritten: "Your request to cancel within 14 days reached us on {day} (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it.",
  fourteenDone: "Your membership is cancelled and has ended. You will not be charged for it again. What goes back to your card is on its way, and an email tells you each amount; an amount that was only held is let go.",

  // ---- Between two months.
  nextBeingStarted: "<b>Your next month is being started.</b> {amount} is being held on your card right now. This page shows your time as soon as that is done; it usually takes less than a minute.",
  monthEndedPausing: "<b>Your month has ended.</b> Your membership is being paused, and no new month is charged. This page shows it in a moment.",
  monthEndedRenewing: "<b>Your month has ended.</b> Your next month is being started. This page shows your time as soon as that is done; it usually takes less than a minute.",
  /** Beside "Cancel membership" while there is no month that has started: what the press does, as far as it is certain. */
  cancelBetweenOpenPayment: "If the payment is still open when you press this, it is cancelled, your membership is paused at once and nothing is charged for the new month. If it has gone through by then, the new month is yours, and your membership ends when that month is over.",
  cancelBetweenNotStarted: "If your next month has not started when you press this, no new month is charged and your membership is paused. If it has started by then, that month is yours, and your membership ends when it is over.",

  // ---- A monthly payment that did not go through.
  unpaid: "<b>Your monthly payment did not go through.</b> Until it does you have no member time and cannot book as a member.",
  /** The same when the member's bank wants an approval. */
  unpaidApprove: "<b>Your monthly payment did not go through.</b> Your bank wants you to approve it yourself. Until it does you have no member time and cannot book as a member.",
  payNow: "Pay now: {amount}",
  unpaidUntil: "If no payment has gone through by <until></until>, your membership is paused. Nothing is charged while it is paused.",
  /** The same while the card is still tried by itself. */
  unpaidUntilTry: "We also try your card again on <next></next>. If no payment has gone through by <until></until>, your membership is paused. Nothing is charged while it is paused.",
  cancelUnpaid: "If the payment is still open when you press this, it is cancelled, your membership is paused at once and nothing is charged. If it has gone through by then, that month is yours, and your membership ends when it is over.",

  // ---- Paused: what resuming brings back.
  // The founder's words (29 December 2026): "When you resume, you get your membership at the price you had." is
  // enough. Said for every pause that keeps the member's price (plans/134; and a pause with an account or with her
  // calls, which keeps their time too). The exact time and price stand on the page where they resume.
  pausedResumingOwnPrice: "When you resume, you get your membership at the price you had.",
  // A pause that keeps nothing of theirs: never "the price you had".
  pausedResumingAnew: "When you resume, you get {host}'s membership as it is on that day.",

  // ---- Ended. `{reason}`: why, as the database keeps it.
  ended: "<b>Ended.</b> You are not charged for it again. It cannot be resumed or switched back on; coming back needs a new invitation from {host}. Your receipts, and anything paid back, are below.",
  endedWhy: "<b>Ended: {reason}.</b> You are not charged for it again. It cannot be resumed or switched back on; coming back needs a new invitation from {host}. Your receipts, and anything paid back, are below.",

  // ---- A host's offer of less time.
  // Three short sentences under the title, which names the host (the founder, 15 December 2026: "a lot of text and not
  // worded in the most clear way"): what is offered against what they have, from when, and what a "no" means.
  // The pages write the moment as its day alone (the founder: "do you really need to say the exact time of 12:28 AM").
  offer: "{offered} a month for {offeredAmount}, instead of {own} for {ownAmount}, from your next month. This month does not change.",
  // The founder's sentence (15 December 2026): the day is named, and what they can come back to.
  offerPause: "With \"No thanks\" or no answer before <when></when>, your membership pauses after this month.",
  /** `{time}`: the time of the host's membership as it is now, which is what a resuming gives. */
  offerSmallRegular: "You can resume later at the regular {time} a month, if there is room.",
  /** The same while her membership is switched off. */
  offerSmall: "You can resume later, if there is room.",
  // What the phone app asks before each answer is sent.
  offerAcceptSure: "{time} a month for {amount}, from your next month.",
  offerDeclineSure: "Your membership pauses when this month ends. {host} cannot undo that.",
  /** The button that accepts an offer of less time, and of more time. */
  acceptTime: "Accept {time} a month",

  // ---- A host's offer of more time (plans/133).
  // (The same three short sentences as the box for less time, above.)
  more: "{offered} a month for {offeredAmount}, instead of {own} for {ownAmount}. It would start with your next month, on <when></when>. Nothing changes unless you accept.",
  /** What "Accept" asks once more: the amount, the day and the card. */
  moreSure: "From <when></when> you pay {amount} a month for {time} with {host}, on the card saved for this membership. Nothing is charged today.",

  // ---- The monthly receipts.
  noReceipts: "Nothing has been charged.",
  /** What the month was. One of the sentences below follows it: what became of its money. */
  receiptWhat: "{time} of talk time: {total}.",
  receiptProblem: "This month's payment has a problem that we are looking into.",
  receiptProblemTaken: "This month's payment has a problem that we are looking into; {taken} was taken so far.",
  nothingCharged: "Nothing was charged.",
  /** Why a month was not charged, as one whole sentence for each way a month ends that the database keeps. */
  notCharged: {
    cancel_now: "Nothing was charged, because you chose \"Cancel now\".",
    // (A month is given up after 7 days without a payment, and also when the member or the host cancels while its payment is still open.)
    given_up: "Nothing was charged, because its payment did not go through, or was cancelled before it did.",
    ending: "Nothing was charged, because the membership ended.",
    account_paused: "Nothing was charged, because the membership was paused with one of the two accounts.",
    card_step: "Nothing was charged, because the card step was not finished in time.",
    no_room: "Nothing was charged, because the host's hours had no room.",
    hold_lost: "Nothing was charged, because your bank released the hold before it was taken.",
    cancelled_at_stripe: "Nothing was charged, because the payment was cancelled.",
    offer_off: "Nothing was charged, because the host had switched the membership off.",
    switch: "Nothing was charged, because memberships were not being renewed.",
    // (The apps' switch was turned while a card step begun in a phone app was still open: membership/app-switch.ts.)
    app_switch: "Nothing was charged, because the card step was not finished in the app.",
  },
  receiptNotPaid: "Not paid yet.",
  // When it is taken stands once, at the top of the page (the founder, 21 December 2026: less to read), not here again.
  receiptHeld: "Held on your card, not yet taken.",
  receiptPaid: "{amount} paid.",
  receiptPaidOn: "{amount} paid on <when></when>.",
  /**
   * Where a paid month's money is, place by place. Every figure is the month's own. The last one adds up everything
   * that is still to be paid back, also what is only owed or could not be sent yet: so it is not said to be "on its
   * way". How each amount stands is said line by line under it (`payBack`).
   */
  receiptPlaces: "Used on calls: {used}. Set aside for booked calls: {aside}. Not used yet: {free}. Expired: {expired}. Paid back: {paidBack}.",
  receiptPlacesToPay: "Used on calls: {used}. Set aside for booked calls: {aside}. Not used yet: {free}. Expired: {expired}. Paid back: {paidBack}, and {toPay} is still to be paid back.",
  /** After either of the two: what was closed as not owed was never paid (plans/127-paid-by-hand.md). */
  receiptClosed: "Closed with nothing paid: {amount}.",
  receiptFrozen: "This month's payment is disputed with your bank, so nothing of it moves until that is settled.",
  /**
   * One amount that goes back to the card, with where it stands. "Paid back" is said only for a line the bank has
   * called paid. The line's own reason, as the database keeps it, follows each of these but the two of `notOwed`
   * (those reasons promise a payment). `{app}`: the app's name.
   */
  payBack: {
    // Closed by the founder, because it could not go to the card (plans/127-paid-by-hand.md): paid another way, or
    // not owed after all. Neither is said to have gone to the card.
    byHand: "{amount} paid back to you. It could not go to your card, so {app} paid it another way.",
    byHandOn: "{amount} paid back to you on <when></when>. It could not go to your card, so {app} paid it another way.",
    notOwed: "{amount} was to be paid back to you. {app} closed this with nothing paid: it is not owed any more. If that is wrong, write to {supportEmail}.",
    notOwedOn: "{amount} was to be paid back to you. {app} closed this on <when></when> with nothing paid: it is not owed any more. If that is wrong, write to {supportEmail}.",
    /** One whose tries ended for good: it is paid by hand. */
    stopped: "{amount} is to be paid back to you, and it could not be paid to your card. {app} will write to you about another way to pay it.",
    waiting: "{amount} is to be paid back to your card, and could not be sent yet. We keep trying and are looking into it; you do not need to do anything.",
    paid: "{amount} paid back to your card.",
    paidOn: "{amount} paid back to your card on <when></when>.",
    onItsWay: "{amount} is being paid back to your card.",
  },

  // ---- Resuming.
  resumeKeptCalls: "Your membership was paused because {host} was not taking calls, so you come back as you were: with the time you had, at the price you had (or at {host}'s member price of today, if that is lower). A new month starts today.",
  resumeKeptAccount: "Your membership was paused because one of the two accounts was paused, so you come back as you were: with the time you had, at the price you had (or at {host}'s member price of today, if that is lower). A new month starts today.",
  resumeAnew: "Resuming is like joining again: you get {host}'s membership as it is now, and a new month starts today.",
  // After a pause the member did not cause (plans/134): her time of today, the member's own price.
  resumeOwnPrice: "You come back with {host}'s membership time of today, at the price you had (or at {host}'s member price of today, if that is lower). A new month starts today.",
  resumeSmall: "The next page asks for your card. Nothing is held before that. Resuming needs room in {host}'s hours; if there is none right now, you are told and nothing changes.",

  // ---- Paying a month that did not go through.
  payOver:
    "The time to pay for this month is over. We are checking with the bank what became of your payment. If your card was held in time, your membership goes on and this page shows it in a moment. If not, your membership is paused and nothing is charged; you can resume it from its page.",
  payWhat: "<b>{amount} for {time}</b> of talk time with {host}: your next month. The payment did not go through. Until it does you have no member time.",
  /** The same when the member's bank wants an approval. */
  payWhatApprove: "<b>{amount} for {time}</b> of talk time with {host}: your next month. Your bank wants you to approve this payment yourself. Until it does you have no member time.",
  payUntil: "You can pay until <when></when>. After that your membership is paused, and nothing is charged.",
  payButton: "Hold {amount} for this month",
  paySmall: "The amount is only held at first. It is taken when you make your first booking of the month, or after 72 hours, whichever comes first. The card you use here is kept for the monthly payment from now on.",

  // ---- What a person is told after a step (the website's page shows it above everything; the app is sent it with the answer).
  nowPaused: "Your membership is paused now. Nothing more is charged.",
  cancelled: "Your membership is cancelled: it will not renew. This page shows how it stands now.",
  cancelledNow: "Your membership is paused as of now, and nothing is charged for this month. The hold on your card is being let go; your bank may still show it for a few days.",
  keptStillPausing: "Your own cancelling is taken back. Your membership is still set to pause when this month ends; this page says why.",
  kept: "Your own cancelling is taken back, and nothing is charged today. This page shows your next payment, or what still stands in its way.",
  accepted: "You accepted. The smaller time starts with your next month; the month you paid for does not change, and nothing is charged today.",
  declined: "You said \"No thanks\". You keep the month you paid for, and your membership is paused when it ends. You can resume it later when there is room.",
  moreAccepted: "You accepted. The bigger time starts with your next month. Nothing is charged today.",
  moreDeclined: "You said \"No thanks\". Nothing changes.",
} as const;
export type MemberTerms = typeof MEMBER_TERMS;

/**
 * What only the website's pages of a member say (the area "membership-web"): the ways back, the titles of the
 * browser's tab, an invitation's link that is no longer open, the card form as the browser draws it, and what is
 * said when a press of "Cancel within 14 days" could not be confirmed. The phone apps have their own screens for
 * all of it, so the door for the phone apps never reads this area.
 *
 * Not here, because each stands once: "← My account" (the area "cards"), "One moment…" ("app"), "Checking…"
 * ("home"), "Check again" and "The payment could not be confirmed yet. Please reload the page in a moment."
 * ("call"), and "Nothing was charged." ("member-terms").
 */
export const MEMBERSHIP_WEB_WORDS = {
  /** The title of the browser's tab, the same whoever asks: nothing is given away before it is known who may see the page. */
  tabTitle: "My membership",
  joinTabTitle: "Membership",
  /** The ways back at the top of a page. */
  backToMembership: "← My membership with {host}",
  backToMine: "← My membership",

  // ---- An invitation's link that is no longer open.
  closedTitle: "This invitation is no longer open",
  /** `<account>`: the link to "My account". */
  closedUsed: "It was already used to join, and cannot be used a second time. How that membership stands is on <account>My account</account>.",
  /** What became of it, by the outcome the database keeps. "Nothing was charged." follows each. */
  closedWhy: {
    ran_out: "Its 24 hours are over.",
    taken_back: "The host took it back.",
    replaced: "The host has sent you a newer invitation since. Please use the link in the newer email.",
  },
  closedOther: "It can no longer be used.",
  closedAskAgain: "If you would still like to join, ask the host to invite you again.",

  // ---- The card form, as the browser draws it.
  bankDidNotApprove: "Your bank did not approve the payment. Please try again, or use another card.",
  cardNotUsed: "Your card could not be used. Please try another card.",
  bankWantsApproval: "Your bank wants you to approve this payment.",
  toMyBank: "Continue to my bank",

  /** A press of "Cancel within 14 days" whose outcome is not known: anything may have happened after the ending was saved. */
  fourteenNotKnown: "We could not confirm what happened. Look at this page: if it says your membership has ended, it was cancelled and you do not need to press again.",
} as const;
export type MembershipWebWords = typeof MEMBERSHIP_WEB_WORDS;

/**
 * What a member's own step is refused with, where the step itself refuses (the area "member-refusals"): the page
 * was drawn for another month than the one that is current now, and nothing is done. Only the server says it.
 * (What the money functions refuse with is piece 4b1's.)
 */
export const MEMBER_REFUSALS = {
  movedOnPay: "Your membership has moved on since this page was opened. Nothing was started. Please look at it again.",
} as const;

/**
 * The host as a sentence names her: her name as it is, and her stand-in ("your host", for a host with no name to
 * show) in the language of the sentence it stands in. `standIn`: the stand-in as the reader's language says it,
 * which is what a page hands over; `inside`: the language that sentence is written in, English while it still
 * waits for its translation. So nobody reads "…a new invitation from deine Gastgeberin."
 */
export function hostInside(name: string, standIn: string, inside: string): string {
  return inside === ENGLISH && name === standIn ? MEMBERSHIP_WORDS.yourHost : name;
}
