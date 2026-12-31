/**
 * The sentences of the emails about a membership, each written whole
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5d): what ./emails.ts writes to a member and
 * to a host, the reminder before a month ends (src/lib/notifications/membership-reminders.ts), and the note of
 * "Cancel within 14 days" that goes into the email about the ending (./fourteen-days.ts). Two areas:
 *
 * - "membership-email" (`MEMBERSHIP_EMAIL`): what an email is called (its subject), what happened and why, and the
 *   line over a link;
 * - "membership-email-terms" (`MEMBERSHIP_EMAIL_TERMS`): what an email tells a person about money, a day by which
 *   something happens, cancelling, and what follows if they do nothing. An area of its own that a round of
 *   translating can leave out until a lawyer has read it.
 *
 * An email is written for the person who RECEIVES it, in their language, whoever pressed the button: the functions
 * that pick a sentence and fill its blanks are in ./email-words.ts (`membershipEmails`).
 *
 * An entry is one sentence, or the sentences of one paragraph that always stand together. A paragraph that says
 * one of several things is put together from whole sentences, with a space between; paragraphs are parted by an
 * empty line; the greeting is the frame's (src/lib/email-frame-words.ts). The address of a page that stands on a
 * line of its own is not here: it is no sentence.
 *
 * The blanks: {host} is the host as her customers know her, {member} the member's name, {amount}, {price} and the
 * like are money as it is written everywhere ("$60.00"), {time} is member time as the area "lengths" writes it
 * ("1 hour 30 minutes"), {when} a moment in the receiver's time zone ("Saturday, December 12 at 7:30 AM PST"),
 * {url} the address of a page, {app} the app's name, {button} and {page} the name of a button or a page as the
 * screens say it (read from the screens' own areas, so that a person finds the button the email names).
 *
 * Emails are for the server only: the phone apps never carry these areas.
 *
 * Sentences only. Imports nothing.
 */
export const MEMBERSHIP_EMAIL = {
  // ---- The line over the link to a member's own page.
  yourMembership: "Your membership: {url}",

  // ---- Paused: the two subjects, and why, as one whole sentence for each reason the database keeps.
  pausedSubject: "Your membership with {host} is paused",
  pausedHostSubject: "{member}'s membership is paused",
  /** To the member. `other`: a reason that has no sentence of its own. */
  pausedMember: {
    // Never which of the two, and never why that account was paused.
    account: "Your membership with {host} is paused, because one of the two accounts was paused.",
    // Never why she is not taking calls (plans/99-host-misses-calls.md, rule 12).
    host_calls: "Your membership with {host} is paused, because the host is not taking calls at the moment.",
    payment: "Your membership with {host} is paused, because the monthly payment did not go through.",
    cancel_now: "Your membership with {host} is paused, because you cancelled it.",
    member: "Your membership with {host} is paused, because you cancelled it, and the month you paid for has ended.",
    host: "Your membership with {host} is paused, because the host paused it.",
    offer_off: "Your membership with {host} is paused, because the host switched the membership off.",
    switch: "Your membership with {host} is paused, because memberships are not being renewed at the moment.",
    no_room: "Your membership with {host} is paused because of {host}'s availability.",
    offer: "Your membership with {host} is paused, because the offer of less time was not accepted.",
    hold_lost: "Your membership with {host} is paused, because your bank released the hold on your card before the payment was taken.",
    card_step: "Your membership with {host} is paused, because the card step was not finished in time.",
    other: "Your membership with {host} is paused, because it could not go on.",
  },
  /**
   * The same to the host, about her member: "they" and "their" where the member reads "you" and "your". (She is
   * never written to when she herself is not taking calls: that pause has its own email.)
   */
  pausedHost: {
    account: "{member}'s membership with you is paused, because one of the two accounts was paused.",
    payment: "{member}'s membership with you is paused, because the monthly payment did not go through.",
    cancel_now: "{member}'s membership with you is paused, because they cancelled it.",
    member: "{member}'s membership with you is paused, because they cancelled it, and the month you paid for has ended.",
    host: "{member}'s membership with you is paused, because the host paused it.",
    offer_off: "{member}'s membership with you is paused, because the host switched the membership off.",
    switch: "{member}'s membership with you is paused, because memberships are not being renewed at the moment.",
    no_room: "{member}'s membership with you is paused because of your availability.",
    offer: "{member}'s membership with you is paused, because the offer of less time was not accepted.",
    hold_lost: "{member}'s membership with you is paused, because their bank released the hold on their card before the payment was taken.",
    card_step: "{member}'s membership with you is paused, because the card step was not finished in time.",
    other: "{member}'s membership with you is paused, because it could not go on.",
  },
  /** To the host, under the reason, where her member can resume by themselves. */
  pausedHostStays: "They stay in your member list as paused and can resume by themselves. If you do not want that, end their membership there.",

  // ---- The member can resume: after the pause of an account, and when the host takes calls again.
  canResumeSubject: "You can resume your membership with {host}",
  // Paused because her hours had no room, and there is room again (plans/191, rule 3). The subject is the home row's sentence.
  roomBackSubject: "{host} has new openings",
  roomBack: "Your membership with {host} was paused because of {host}'s availability. {host} has new openings. Resume your membership while they are still available.",
  canResumeAccount: "Your membership with {host} was paused because one of the two accounts was paused. That pause is over.",
  takesCallsAgain: "{host} is taking calls on {app} again.",

  // ---- Ended. {reason}: why, as the database keeps it, looked up in the email's language.
  endedSubject: "Your membership with {host} has ended",
  endedMember: "Your membership with {host} has ended: {reason}.",
  /** After the host's own "End membership" (plans/196): no reason is said; what she wrote for the member, if anything, stands under it. */
  endedMemberByHost: "Your membership with {host} has ended.",
  endedHostSubject: "{member}'s membership has ended",
  endedHost: "{member}'s membership with you has ended: {reason}.",
  /** To the host after her own "End membership" (plans/196): she is not told that she ended it. */
  endedHostByHost: "{member}'s membership with you has ended.",
  /** A host is never told that a member has a bank dispute: these words stand in the reason's place. */
  endedHostNoReason: "{member}'s membership with you has ended: it could not go on.",

  // ---- An invitation that is over without a joining. (The invitation's own subject is the heading of its page: the area "membership".)
  inviteOverSubject: "The invitation from {host} is no longer open",
  inviteRanOut: "The invitation to {host}'s membership was open for 24 hours and has run out.",
  inviteTakenBack: "{host} has taken back the invitation to the membership.",
  inviteOverHostSubject: "Your invitation to {member} has run out",
  /** {page}: the name of her page of people, as her home page says it. */
  inviteOverHost: '{member} did not join within 24 hours, so the invitation has ended and its place is free again. You can invite them again from "{page}".',

  // ---- Someone joined, or came back after a pause. To the host.
  joinedSubject: "{member} is now a member",
  resumedSubject: "{member} has resumed their membership",
  joinedCanBook: "They can book your open times without waiting for your answer.",

  // ---- The renewal: stopped by the member (to the host), and taken back.
  stoppedHostSubject: "{member} has cancelled their membership",
  backStillSubject: "Your membership with {host}: still set to pause",
  backGoesOnSubject: "Your membership with {host} goes on",
  backHostStillSubject: "{member}'s membership is still set to pause",
  backHostKeepsSubject: "{member} keeps their membership",
  backHostGoesOnSubject: "{member}'s membership goes on",

  // ---- A host's offers of less and of more time. (The subject of an offer of more time is the heading of that offer on the member's page: the area "membership".)
  lessOfferSubject: "{host} offers you less time instead of a pause",
  lessOutcomeSubject: "Your membership with {host}: the offer of less time",
  lessOutcomeHostSubject: "{member} and your offer of less time",
  moreAcceptedHostSubject: "{member} accepted more time",
  moreOutcomeSubject: "Your membership with {host}: the offer of more time",
  moreOutcomeHostSubject: "{member} and your offer of more time",

  // ---- The host switched her membership off.
  offerOffSubject: "{host} is not offering the membership at the moment",

  // ---- The reminder before a month ends: the line over the link of an offer to answer.
  reminderAnswerHere: "Answer here: {url}",
} as const;

export type MembershipEmailWords = typeof MEMBERSHIP_EMAIL;

/**
 * What an email about a membership tells a person about money and time: what is held, taken and paid back and
 * when, what cancelling does, until when an offer can be answered and what follows without an answer, at which
 * price a paused membership is resumed. Wording a person relies on: an area of its own.
 */
export const MEMBERSHIP_EMAIL_TERMS = {
  // ---- The monthly receipt, to the member.
  receiptSubject: "Your membership with {host}: {amount} for this month",
  /** {when}: the moment the month ends. */
  receiptMonth: "A new month of your membership with {host} has started. It gives you {time} of talk time and runs until {when}. Time you have not used by then expires.",
  /** {when}: the moment the held amount is taken at the latest. */
  receiptHeld: "{amount} is held on your card now. It is taken when you make your first booking of this month, or on {when}, whichever comes first.",
  receiptCancel: "If you cancel before it is taken, nothing is charged.",

  // ---- A monthly payment that did not go through, to the member.
  failedSubject: "Your membership payment for {host} did not go through",
  failedNotHeld: "We could not hold {amount} on your card for the next month of your membership with {host}.",
  // Why: one of these four.
  failedHoldLost: "Your bank released the hold on your card before the payment was taken.",
  failedNoCard: "We have no card of yours to try.",
  failedApprove: "Your bank wants you to approve this payment yourself.",
  failedRefused: "Your bank refused it.",
  failedUntil: "Until it goes through you have no membership time and cannot book as a member.",
  failedPayHere: "You can pay here: {url}",
  // Whether the app tries the card again by itself: one of these two.
  failedTryAgain: "We will also try your card again.",
  failedNoMoreTries: "We will not try by ourselves again.",
  /** {when}: the moment the app gives the month up. */
  failedGiveUp: "If no payment has gone through by {when}, your membership is paused. Nothing is charged while it is paused, and you can resume it whenever you like.",

  // ---- Paused with an account (plans/53): the paid month is settled as after an ending, and resuming waits for the account.
  pausedAccountMoney:
    "Member calls that were still to come are cancelled at no charge. If this month was already paid for, the membership time you had not used is paid back to your card, and you get an email when that has gone through; if its amount was only held on your card, the hold is let go. (If your bank is disputing a payment, that month's money stays where it is until the bank has decided.)",
  pausedAccountResume:
    "No new month is started while it is paused. You stay in {host}'s member list, and you can resume once that pause is over, if there is room in {host}'s hours then: we will write to you. When you resume, you come back with the time you had, at the price you had (or at {host}'s member price of that day, if that is lower).",
  /** The same pause, to the host. */
  pausedAccountHost: "Their member calls that were still to come are cancelled, and membership time they had paid for and not used is paid back to them. They stay in your member list as paused, and can resume by themselves once that pause is over.",

  // ---- Paused because the host is not taking calls (plans/99), to the member alone.
  pausedCallsMoney: "Nothing is charged while it is paused. If an amount was held on your card for a new month, the hold is let go; your bank may still show it for a few days.",
  pausedCallsResume: "You stay in {host}'s member list. Once {host} takes calls again we write to you, and you can resume by yourself: with the time you had, at the price you had (or at {host}'s member price of that day, if that is lower).",

  // ---- Paused for any other reason, to the member.
  /** First, only after "Cancel now". */
  pausedCancelNow: "Nothing was charged for this month. If an amount was held on your card, the hold is let go; your bank may still show it for a few days.",
  /** Then "You can still book Maya like any customer." (the area "membership"), and what resuming gives. */
  pausedNoTime: "Nothing is charged while it is paused, and you have no membership time.",
  // What resuming gives: after a pause the member did not cause they keep their price (plans/134); otherwise it is like joining again.
  pausedResumeOwnPrice: "When you resume, you get {host}'s membership time as it is then, at the price you had (or at {host}'s member price of that day, if that is lower).",
  pausedResumeAnew: "When you resume, you get {host}'s membership as it is then.",

  // ---- The member can resume: how. Under both "you can resume" emails.
  canResumeHow:
    "Your membership is still paused, and no new month starts until you resume it yourself. When you resume, a new month starts, with the time you had, at the price you had (or at {host}'s member price of that day, if that is lower). If resuming is not possible at that moment (the host's hours may be full, say), the page tells you why.",

  // Under "there is room again" (plans/191, rule 3): a member paused for no room comes back with her membership
  // time as it is then, at the price they had, as the pause email said. The same paragraph otherwise.
  roomBackHow:
    "Your membership is still paused, and no new month starts until you resume it yourself. When you resume, a new month starts, with {host}'s membership time as it is then, at the price you had (or at {host}'s member price of that day, if that is lower). If resuming is not possible at that moment (the host's hours may be full, say), the page tells you why.",

  // For a member whose price is in another money than the host's membership of today (plans/182, part 14): they
  // come back only as someone who joins. The same paragraph, without "the time you had, at the price you had".
  canResumeHowAnew:
    "Your membership is still paused, and no new month starts until you resume it yourself. When you resume, you get {host}'s membership as it is then. If resuming is not possible at that moment (the host's hours may be full, say), the page tells you why.",

  // ---- Ended.
  endedNoCharge: "You will not be charged for it again. Member calls that were still to come are cancelled.",
  /** After it, unless the note of "Cancel within 14 days" has said what goes back. */
  endedPaidBack: "Membership time you had not used is paid back to your card; you get an email when that has gone through. (If your bank is disputing a payment, that month's money stays where it is until the bank has decided.)",
  endedHostMoney: "Member calls with them that were still to come are cancelled, and membership time they had not used is paid back to them.",

  // ---- A pay-back has gone through. The pay-back's own reason follows the first sentence (the area "membership-reasons").
  payBackSubject: "{amount} paid back to your card",
  payBack: "{amount} of your membership with {host} has been paid back to your card.",
  payBackDays: "Your bank may take a few days to show it.",
  // Paid another way, because it could not go to the card (plans/127-paid-by-hand.md).
  payBackByHandSubject: "{amount} paid back to you",
  payBackByHand: "{amount} of your membership with {host} has been paid back to you. It could not go to your card, so {app} paid it another way.",
  payBackWrite: "If you have not received it, write to {supportEmail}.",

  // ---- An invitation. {monthly}: what a month costs. (No price per 15 minutes: a member pays by the month, plans/194, part 4.)
  invited: "{host} invites you to become a member: {time} of talk time each month for {monthly} a month. As a member you book without waiting for an answer, also in times kept for members.",
  /** {when}: the moment the invitation runs out. */
  /** Only where a member's time costs less than her regular price (plans/195-invite-with-a-message.md). */
  invitedCheaper: "That is {percent}% off the regular price.",
  invitedUntil: "This invitation is open until {when}.",
  // (After "the invitation has run out" or "was taken back" come two sentences the member's own page says too,
  // read from where they stand: "Nothing was charged." (the area "member-terms") and "You can still book Maya like
  // any customer." (the area "membership").)

  // ---- Someone joined, or came back after a pause. To the host: what they get for what, and how she is paid.
  joinedNew: "{member} has joined your membership: {time} a month for {amount}.",
  joinedResumed: "{member} has resumed their membership with you: {time} a month for {amount}.",
  joinedPaid: "You are paid as their time is used, and for unused time when each month ends.",
  /** For a host whose customers' cards are charged in the host's own name (plans/78): the month is one earning. */
  joinedPaidOwnAccount: "The month's money, less the fee, is in your own Stripe account from the day it is taken. You can collect it once the month is over: one day after its end at the earliest. Money that goes back to them (time you cancelled or gave back, say) comes out of it first.",

  // ---- The renewal is stopped. {when}: the moment the paid month ends.
  stoppedByMemberSubject: "Your membership with {host} ends on its paid month's last day",
  stoppedByHostSubject: "{host} has paused your membership after this month",
  stoppedByMember: "You cancelled your membership with {host} after this month.",
  /** {host} stands twice, as the email has always said it. */
  stoppedByHost: "{host} has chosen to pause your membership with {host} after this month.",
  stoppedUntil: "Nothing changes until {when}: your bookings stay, and the time you have left can still be booked and used. No new month is charged. On that day your membership is paused.",
  /** {button}: "Keep my membership", as the member's page calls it. */
  stoppedChangeMind: 'Changed your mind? Until then you can switch it back on with "{button}".',
  stoppedPausedCosts: "A paused membership costs nothing, and you can resume it by yourself when there is room.",
  /** To the host, in her own time zone. */
  stoppedHost: "{member} has cancelled their membership with you. It runs until {when} and is then paused. Until then they can still book and use their time, and they can switch it back on.",

  // ---- One side takes its stop back: how things really stand. To the member; `{button}` is "Keep my membership" or "No thanks".
  /** The member switched it back on, and the host's own pause still stands. */
  backMemberHostStop: "You switched your membership with {host} back on. But {host} has paused it after this month, so it is still paused when the month you paid for ends. Only {host} can take that back.",
  backMemberDeclined: 'You switched your membership with {host} back on. But you said "{button}" to the smaller time {host} offered, so it is still paused when the month you paid for ends. You can resume it later, when {host} has room.',
  /** The host took her pause back, and the member's own stop still stands. */
  backMemberOwnStop: '{host} has taken back the pause. But you cancelled your membership yourself, so it is still paused when the month you paid for ends, unless you switch it back on with "{button}".',
  backMemberOfferOff: '{host} has taken back the pause. But the membership was switched off for a while during this month, which stopped your renewal, so it is still paused when the month you paid for ends, unless you switch it back on with "{button}".',
  /** Nothing else stands in the way: it renews. */
  backMemberByMember: "You switched your membership back on. Your membership with {host} renews as before at the end of the month you paid for. Nothing is charged today.",
  backMemberByHost: "{host} has taken back the pause. Your membership with {host} renews as before at the end of the month you paid for. Nothing is charged today.",
  // The same to the host.
  backHostHostStop: "{member} has switched their membership back on. Your own pause after this month still stands, so it is paused when their paid month ends unless you take the pause back.",
  backHostDeclined: '{member} has switched their membership back on. But they said "{button}" to the smaller time you offered, and that stands, so it is still paused when their paid month ends. They can resume it later, when you have room.',
  backHostOwnStop: "You took back the pause for {member}. They cancelled their membership themselves, so it is still paused when their paid month ends unless they switch it back on.",
  backHostOfferOff: 'You took back the pause for {member}. Their renewal is still stopped, because your membership was switched off for a while during this month. Only they can bring it back, with "{button}".',
  backHostByMember: "{member} has switched their membership back on. It renews as before.",
  backHostByHost: "You took back the pause for {member}. Their membership renews as before.",

  // ---- The host lowered the member price.
  priceSubject: "Your membership with {host} will cost less",
  /** With an offer of less time still open: there is no "next month for the same time" to promise (plans/134). {time}: the offered time. */
  priceWithOffer:
    "{host} has lowered the member price. {host}'s offer of {time} a month still needs your answer. If you accept, you pay {amount} a month from your next month. If you say no, or do not answer in time, your membership is paused when this month ends. The month you have already paid for does not change.",
  priceLowered: "{host} has lowered the member price.",
  // From when: one of these two. {open}: what the month whose payment is open keeps; {before}: what a month cost until now.
  priceOpenMonth: "The month whose payment is open now keeps its amount of {open}. From the month after it you pay {amount} a month, for the same {time}.",
  priceNextMonth: "From your next month you pay {amount} a month instead of {before}, for the same {time}.",
  priceNoChange: "The month you have already paid for does not change. You do not have to do anything.",

  // ---- The host offers less time instead of a pause. {offered} and {now}: the two times; {offeredAmount} and {nowAmount}: what a month of each costs; {when}: the day the next month starts.
  lessOffer: "{host} offers you {offered} a month instead of {now}, at your same price. You would pay {offeredAmount} a month instead of {nowAmount}, from your next month on {when}. Answer before then.",
  lessOfferElse: "If you say no, or do not answer in time, your membership is paused when this month ends. The month you paid for stays as it is either way.",
  lessOfferStays: "The smaller time stays.",
  // What became of it. To the member.
  lessAccepted: "You accepted {time} a month with {host}. It applies from your next month, and you pay less from then on. Nothing is charged today.",
  lessDeclined: "You said no to less time with {host}. Your membership is paused when the month you paid for ends. You can resume it by yourself when there is room.",
  lessTakenBackKept: "{host} has taken back the offer of less time. Your membership goes on with the time you had.",
  lessTakenBackPaused: "{host} has taken back the offer of less time. Your membership is paused when the month you paid for ends. You can resume it by yourself when there is room.",
  // To the host.
  /** The member said yes to less time, or to more. */
  hostAccepted: "{member} accepted {time} a month. It applies from their next month.",
  lessHostDeclined: "{member} said no to less time. Their membership is paused when their paid month ends.",
  lessHostTakenBackKept: "You took back the offer of less time to {member}. Their membership goes on with the time they had.",
  lessHostTakenBackPaused: "You took back the offer of less time to {member}. Their membership is paused when their paid month ends.",

  // ---- The host offers more time (plans/133).
  moreOffer: "{host} offers you {offered} a month instead of {now}, at your same price. You would pay {offeredAmount} a month instead of {nowAmount}, from your next month on {when}.",
  moreOfferElse: "Nothing changes unless you accept. You can answer until then.",
  moreAcceptedSubject: "Your membership with {host}: {time} a month from your next month",
  /** {when}: the day the bigger amount is first held. */
  moreAccepted: "You accepted {time} a month with {host}. From {when} you pay {amount} a month, on the card saved for this membership. Nothing is charged today, and the month you paid for does not change.",
  moreAcceptedCancel: "You can cancel before that day, and then the bigger amount is never charged.",
  moreHostDeclined: "{member} said no to {time} a month. Their membership goes on with the time they have.",
  moreTakenBack: "{host} has cancelled the offer of {time} a month. Your membership goes on with the time you have.",

  // ---- The host switched her membership off. {when}: the moment the paid month ends; {button}: "Keep my membership".
  offerOff: "{host} has switched the membership off. Nothing changes until {when}: your bookings stay, and the time you have left can still be booked and used. No new month is charged, and on that day your membership is paused.",
  offerOffKeep: 'If {host} switches the membership on again before then, you can keep yours with "{button}". After that day you can resume it whenever it is offered again and there is room.',

  // ---- The reminder before a month ends (src/lib/notifications/membership-reminders.ts). What it says is kept
  // beside the email as facts, and asked again by them when it is sent: never by these words.
  // (No countdown in the subject: a reminder written late, after the helper was down, would then give the wrong one. The text names the exact moment.)
  reminderSubject: {
    renewal: "Your membership with {host} renews soon",
    offer: "Your membership with {host}: an offer to answer before your month ends",
    pause: "Your membership with {host} will be paused when your month ends",
  },
  /** {time}: the member time that is left, as of the moment of writing. */
  reminderEnds: "Your month with {host} ends on {when}. As this is written you have {time} left.",
  // What becomes of unused time: gone at the month's end, or, for a month in which the host was paused (plans/99), paid back.
  reminderUnusedExpires: "Time you have not used by then expires and is not paid back.",
  reminderUnusedGoesBack: "Time you have not used by then goes back to your card.",
  /** After "expires and is not paid back", for a month with time that came back because the host cancelled. */
  reminderException: "(The one exception: time that came back to you because {host} cancelled a call is paid back to your card if you do not use it.)",
  /** A renewal. {time}: the time of the next month; {when}: the moment the month ends. */
  reminderRenewal: "Your next payment: {amount} for {time}, on {when}. It is first only held on your card.",
  /** {button}: "Cancel membership", as the member's page calls it. */
  reminderCancelHere: 'To cancel before then, use "{button}" here: {url}',
  /** An offer of less time to answer. {time} and {amount}: the offered time and what a month of it costs. */
  reminderOffer: "{host} has offered you less time. Accept by {when} to go on with {time} a month for {amount}. Otherwise your membership is paused then, and nothing is charged.",
  /** A pause: why, by the reason's name (the names of `PauseReason`, membership-reminder-facts.ts). */
  reminderPaused: {
    member_cancelled: "Your membership is paused then, because you cancelled it.",
    said_no_to_offer: 'Your membership is paused then, because you said "{button}" to the smaller time that was offered.',
    host_paused: "Your membership is paused then, because the host paused it after this month.",
    host_switched_off: "Your membership is paused then, because the host switched the membership off during this month.",
    host_not_offering: "Your membership is paused then, because the host is not offering a membership at the moment.",
    not_renewed: "Your membership is paused then, because memberships are not being renewed at the moment.",
  },
  reminderPausedCosts: "No payment is taken. A paused membership costs nothing, and you can resume it when there is room.",

  // ---- The note of "Cancel within 14 days", in the member's email about the ending (./fourteen-days.ts): that it
  // was within the 14 days, what goes back, and which calls stay paid for.
  /** Connect pressed for a request that came in writing. {day}: the day it arrived. */
  noteAsked: "You asked to cancel your new membership within 14 days of joining; your request reached us on {day}.",
  notePressed: "You cancelled your new membership within 14 days of joining.",
  // What goes back: one of these three.
  noteNotCharged: "Nothing was charged for it: the amount that was only held on your card is let go. Your bank may still show it for a few days.",
  noteBackExcept: "What you paid for this month is given back to your card, except for what is listed below. Each amount is confirmed by an email of its own when it has gone through.",
  noteBack: "What you paid for this month is given back to your card. Each amount is confirmed by an email of its own when it has gone through.",
  /** Over the list of calls that stay paid for. */
  noteStaysHead: "These stay paid for, at the member price, under your booking's terms:",
  // One line of that list, after its dash. {when}: the moment the call began or was to begin; {amount}: what is kept of it.
  noteStayUsed: "your call on {when}: {amount} (charged for the call)",
  noteStayLate: "your call on {when}: {amount} (charged because it was cancelled late)",
  /** Calls that had begun, or were cancelled, and are not worked out yet. */
  noteUnsettled:
    "{calls, plural, one {One call that had already begun or taken place is not worked out yet. What it comes to is paid for at the member price, as for any call; the rest of what was set aside for it goes back to your card.} other {# calls that had already begun or taken place are not worked out yet. What they come to is paid for at the member price, as for any call; the rest of what was set aside for them goes back to your card.}}",
} as const;

export type MembershipEmailTerms = typeof MEMBERSHIP_EMAIL_TERMS;
