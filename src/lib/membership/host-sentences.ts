/**
 * The sentences a host reads about her own membership and her members, each written whole
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4d): the "Membership" part of Hosting, the
 * page that shows a change before it is saved, what she is told after each button, what the phone app's host
 * screen is sent, and the membership lines on her list of people. Four areas:
 *
 * - "host-membership" (`HOST_MEMBERSHIP_WORDS`): names, headings, buttons, labels, counts, and where a member
 *   stands;
 * - "host-membership-terms" (`HOST_MEMBERSHIP_TERMS`): what her members pay and what she gets, and what each of
 *   her steps does to a member's money, time or renewal, see there;
 * - "host-membership-web" (`HOST_MEMBERSHIP_WEB_WORDS`): what only the website's pages say. The door for the
 *   phone apps never reads it;
 * - "host-membership-refusals" (`HOST_MEMBERSHIP_REFUSALS`): what a host's own step is refused with where the
 *   step itself refuses, before a money function is asked.
 *
 * Sentences only, and nothing is imported: the functions that pick a sentence and fill its blanks are in
 * ./host-words.ts (`hostSaid`). A sentence that names an exact moment has a mark where the moment stands
 * ("<when></when>"): the reader's own device writes it. Words to stress stand between "<b>" and "</b>". A blank
 * for member time ("{time}") is filled with a length as the area "lengths" writes it: "2 hours 30 minutes". An
 * amount of money is written as everywhere ("$60.00").
 *
 * Not here, because a sentence stands once: what the money functions refuse with (the area "membership-refusals",
 * ./refusal-words.ts), of which the form's place also says "A host whose calls are free cannot offer a
 * membership." and "Your payout account must be ready before you can offer a membership."; "A member", "Pause
 * after this month", "Pause now" and "Do not change anything" (the area "fewer-hours", the step that asks her the
 * same about her members when she cuts her hours); the mark "Paused" ("membership", where a member reads it of
 * their own); "Not yet" ("host-profile"); "Saved." ("notify"); "Close" ("home-calendar"); "Something went
 * wrong. Nothing was changed. Please try again." ("call"); "You are not signed in any more. Sign in again in
 * another tab, then come back here and press the button again." ("kept-time"); and "Joining", "Member", "Paused
 * member", "Invited" on her list of people ("people").
 *
 * A name inside these lists that is also a word the code keeps ("switch_off", "not_open") is only the sentence's
 * name: the code looks a sentence up by it and never shows it.
 */

export const HOST_MEMBERSHIP_WORDS = {
  // ---- The "Membership" part of Hosting.
  title: "Membership",
  /** Memberships were never opened for this host: this, and nothing else. */
  notOpenYet: "Memberships are not open yet.",
  /** The founder's switch is off while she has a membership or members. */
  notOpenNow: "Memberships are not open at the moment. Months that have started go on, and you can still look after your members below. Nothing new can start: no invitations, and nobody can join, resume or renew.",

  // ---- How her offer stands.
  offerOff: "Your membership is switched off. Nobody can be invited, join or resume.",
  /** On the closed row, beside "Membership": how her membership stands (the founder, 30 December 2026: nothing may look offered that is not). */
  rowNotOffered: "Not offered",
  rowOn: "On",
  rowOff: "Off",
  /** Beside "Your membership is on.": the way to the page that says what switching off does. Nothing is switched off before "Save this change" there. */
  switchOff: "Switch off",
  /** `{offered}`: what her weekly hours offer in a month, "10 hours". `{used}`: what her members and invitations use, "4 hours". */
  room: "Your weekly hours offer {offered} a month. Your members and invitations use {used}.",
  /** The same while her offer is on, with the places that are left. */
  roomPlaces: "Your weekly hours offer {offered} a month. Your members and invitations use {used}. Room for {places, plural, one {# more member} other {# more members}}.",
  /** Where the form would be, for someone with no host page. */
  setUpPage: "Set up your host page first.",

  // ---- The form that asks what a change would do.
  formOn: "Offer a membership",
  formPrice: "Member price per hour, in US dollars",
  /** The same where her regular price is known. `{price}`: that price per hour, "$40.00". */
  formPriceRegular: "Member price per hour, in US dollars (your regular price is {price} per hour; it cannot be more)",
  /** The two labels for a host whose price is in another money (plans/182, part 7): her regular price says which. */
  formPriceOwn: "Member price per hour",
  formPriceRegularOwn: "Member price per hour (your regular price is {price} per hour; it cannot be more)",
  formTime: "Time included each month",
  /** Under the two fields: the way to her calendar, where the box for new hours opens with "Members only" chosen. */
  memberHoursAdd: "Add members-only hours",
  memberHoursNow: "Now: {time} a week.",
  /** The row's one button the first time: she has no membership yet, and makes one (the founder, 31 December 2026: "Create membership", not "Offer membership"). */
  formCreate: "Create membership",
  /** The same button for a membership she has and that is not on. Nothing on the way to it reads as "already offered". */
  formOffer: "Offer membership",
  /** The title of the box with her calendar, where what she paints is for members only. */
  memberHoursTitle: "Members-only hours",
  /** The price field's short label, with the money's sign in front of the field and "per hour" behind it (the founder, 30 December 2026; per hour since plans/194, part 4: she types 30, and a quarter of it is stored). */
  formPriceShort: "Member price",
  formPer: "per hour",
  /** The small word at the foot of the row, tucked away: the way to the box that asks before her membership is switched off. */
  switchOffRow: "Switch off membership",

  // ---- Her open invitations, counted, and the way to her list of people, where they are seen and taken back.
  invitations: "{count, plural, one {# open invitation.} other {# open invitations.}}",
  seeInvitations: "See them, or take one back",

  // ---- Her members.
  membersTitle: "My members",
  noMembers: "No members yet.",
  /** Drawn as the day alone, without the hour. */
  memberSince: "Member since <when></when>.",
  atCardStep: "Is at the card step right now.",
  /** The time a member has left, and how the month's end is said: it renews, it does not, memberships are not open, or it hangs on an offer of less time. */
  timeLeft: {
    renews: "{time} left this month. The month ends on <when></when>, and renews then.",
    stopped: "{time} left this month. The month ends on <when></when>, and does not renew.",
    not_open: "{time} left this month. The month ends on <when></when>. It does not renew while memberships are not open.",
    offer: "{time} left this month. The month ends on <when></when>. It renews then only if they accept the smaller time you offered; otherwise it is paused.",
  },
  theyCancelled: "They cancelled: their membership is paused when this month ends.",
  offerSwitchedOff: "You switched your membership off during this month, so it does not renew unless they choose to keep it once it is on again.",
  saidNo: "They said \"No thanks\" to the smaller time you offered. That stands: their membership is paused when this month ends, and they can resume later.",
  youPaused: "You chose \"Pause after this month\".",
  undo: "Undo",
  /** Beside "Undo" while the member's own cancelling, or the stop from her switching the membership off, is there too. */
  undoOtherStop: "(Undoing your pause does not bring the renewal back while the other stop is there.)",
  offered: "You offered them {time} a month instead. They have not answered yet.",
  takeBackKeep: "Take the offer back and keep them at their time",
  takeBackPause: "Take it back and pause them after this month",
  // An offer of less time, for a member who has more than her membership's time (plans/134), and of more time (plans/133).
  lessButton: "Offer less time",
  lessSend: "Yes, offer",
  moreButton: "Offer more time",
  moreLabel: "Time a month",
  /** One choice of the list: the time, and what a month of it costs the member. */
  moreChoice: "{time}, {amount} a month",
  moreSend: "Offer",
  moreNoRoom: "Your open hours have no room for more time. Add hours first.",
  /** `{offered}`: the time she offered. `{now}`: the time the member has. */
  moreOffered: "You offered them {offered} a month instead of {now}. They have not answered yet.",
  moreTakeBack: "Cancel offer",
  end: "End membership",
  /** The question before "End membership". It names the member, so that the "yes" is for that row and no other. */
  endAskTitle: "Are you sure you want to end {name}'s membership?",
  /** The same where the list says "A member". */
  endAskTitleNoName: "Are you sure you want to end this member's membership?",

  // ---- The page that shows a change before it is saved.
  cannotSaveTitle: "This cannot be saved",
  /** What was typed is no price and no time at all. */
  enterPriceAndTime: "Enter a member price and choose a time.",
  nothingChanged: "Nothing was changed.",
  changeTitle: {
    switch_off: "Switch your membership off?",
    switch_on: "Switch your membership on?",
    change: "Change your membership?",
    first_offer: "Offer this membership?",
  },
  nothingToSave: "This is your membership as it is now. There is nothing to save.",
  save: "Save this change",
  saved: "Your membership was saved.",

  // ---- Only the phone app says these.
  // How her offer stands where the apps offer nothing: that it is on, off or not there, and no price and no time of it.
  appOfferOn: "Your membership is on.",
  appOfferOff: "Your membership is switched off.",
  noOffer: "You do not offer a membership.",
  /** The app reads what is stored about her payout account and asks Stripe nothing: said as what was last known. */
  payoutsLastKnown: "Your payout account was not ready when it was last checked. It must be ready before you can offer a membership.",
  // The questions the app asks once more.
  surePauseNowTitle: "Pause now?",
  surePauseTitle: "Pause after this month?",
  /** How such a question begins: the member's name, stressed, then what the pause does (`{what}`: whole sentences, one after the other). */
  sureAbout: "<b>{name}</b>. {what}",

  // ---- Her list of people, and the page about one person.
  /** An open invitation, and the moment it runs out. */
  invitedOpen: "Invited to your membership. The invitation is open until <when></when>.",
  takeBackInvitation: "Take the invitation back",
  /** On the page about one person, in the open. Drawn as the day alone. */
  memberSinceDay: "Member since <when></when>",
  /** Under the line about a member: opens that member's row, as on Hosting (the founder's words). */
  manage: "Manage membership",
  invite: "Invite {name} to my membership",
  /**
   * For a host who has no membership yet, on the page after a good call (plans/199-first-membership-after-a-call.md;
   * the founder, 31 December 2026): the one button, and the heading of the form it opens in place. No sentence
   * beside the button (his: "the button is enough").
   */
  offerAfterCall: "Offer {name} a membership",
  myMembership: "My membership",
  /**
   * What that button asks, in place, before anything is sent (the founder, 30 December 2026, his words:
   * plans/195-invite-with-a-message.md): what her members pay and get, and room for a few words to this person.
   * Its buttons are "Invite" (the area "invite") and "Not now" (the area "app"): a sentence stands once.
   */
  inviteAsk: "Invite {name} to be my member?",
  inviteAskWhat: "My members pay {amount} a month and have {time} of talk time with me.",
  inviteMessageHint: "Add a message to {name} (optional)",
  /** The same hint in the question before "End membership" (plans/196), for a member whose name is not shown. */
  messageHintNoName: "Add a message (optional)",
  /** What the two buttons answer. */
  invited: "Invited. They have 24 hours to join, and a place is kept for them until then. They got an email, and see the invitation on your page.",
  invitationTakenBack: "The invitation was taken back. Its place is free again, and they were told.",
  /** "Save and invite Sam" pressed in a browser that is signed in to another account by now. (Signed out: the sentence of "Keep this time", the area "kept-time".) */
  otherAccount: "This browser is signed in to another account now, so nothing was saved. Load this page again.",
} as const;
export type HostMembershipWords = typeof HOST_MEMBERSHIP_WORDS;

/**
 * What a host is told about her membership's money and about what her steps do: what her members pay and what
 * that is beside her regular price, what our fee leaves her, what switching the membership off or changing it does
 * to her members and her invitations, what pausing, ending and an offer of less or of more time do, the warning
 * before she ends a membership, and what she is told right after each step. She goes ahead on these by pressing
 * the button they stand beside. An area of its own, so that a round of translating can leave it out until a lawyer
 * has read it.
 */
export const HOST_MEMBERSHIP_TERMS = {
  // ---- How her offer stands, and a member's own time and price.
  /** `{amount}`: what a month costs a member. `{time}`: the time included. `{price}`: the member price per hour (plans/194, part 4). */
  offerOn: "<b>Your membership is on.</b> Members pay {amount} a month for {time} ({price} per hour).",
  /** The same where she has a regular price. `{regular}`: what that time costs at her regular price. */
  offerOnRegular: "<b>Your membership is on.</b> Members pay {amount} a month for {time} ({price} per hour). Your regular price for {time} is {regular}.",
  /** The member's own time and price, which may be an older one than her offer's. */
  ownTerms: "{time} a month at {price} per hour.",

  // ---- A paused member. With an account: never which of the two, and never why. For every other pause the host is given no reason.
  memberPaused: "Paused: they pay nothing and have no member time. They can resume by themselves when there is room. If you do not want them to come back, end the membership.",
  memberPausedAccount: "Paused: they pay nothing and have no member time. It was paused because one of the two accounts was paused; they can resume by themselves once that is over and there is room. If you do not want them to come back, end the membership.",

  // ---- A payment that is open, and what pausing does to it.
  unpaid: "Their monthly payment did not go through. They have no member time until it does; it is tried again, and given up after 7 days. Pausing them cancels that payment and pauses them at once.",
  beingTaken: "Their payment for the next month is being taken right now. Pausing them now cancels that payment and pauses them at once.",

  // ---- An offer of less time, and of more time.
  lessWhat: "If they say no, or do not answer before their month ends, they are paused when it ends.",
  moreWhat: "They pay the new amount from their next month, if they accept.",

  // ---- The warning before "End membership".
  endAsk: "Their upcoming member calls would be cancelled, and their unused time paid back to their card. This cannot be undone.",

  // ---- What switching the membership off does, point by point. Each number is of memberships.
  offNobody: "<b>Nobody can be invited, join or resume</b> while your membership is off.",
  offInvitations: "{count, plural, one {# open invitation is} other {# open invitations are}} taken back, and the people are told.",
  offRenewals: "{count, plural, one {# member keeps} other {# members keep}} the month they paid for (also one whose money is still only held) and can use it to its end. Their renewal is stopped: they are paused when the month ends, and they are told by email.",
  offPausedAtOnce: "{count, plural, one {# member whose payment was} other {# members whose payments were}} still open: that payment is cancelled and they are paused at once.",
  offOnAgain: "Switching it on again later charges nobody by itself: a member whose month is still running can choose to keep their membership, and a paused member can resume.",

  // ---- What offering the membership, or changing its price or time, does, point by point.
  changePay: "<b>Members pay {amount} a month for {time}</b> ({price} per hour).",
  changePayRegular: "<b>Members pay {amount} a month for {time}</b> ({price} per hour). Your regular price for {time} is {regular}.",
  changeNewInvitations: "New invitations get this price and time.",
  changeInvitations: "{count, plural, one {# open invitation is} other {# open invitations are}} taken back, because they were for the membership as it was, and the people are told. You can invite those people again.",
  /** Members whose own price goes down for good. `{from}`: the price they pay now, when it is the same for all of them. `{price}`: the new price. `{less}`: what they together pay less a month. `{lessForHost}`: about how much of that is less for her, after our fee. */
  changeLowered: "{count, plural, one {# member pays} other {# members pay}} {from} per hour now. From their next month they will pay {price}, like new members, for good. Together they will pay {less} less a month. After our fee that is about {lessForHost} less for you. They are told by email.",
  /** The same where they do not all pay the same price now. */
  changeLoweredMixed: "{count, plural, one {# member pays} other {# members pay}} more than this per hour now. From their next month they will pay {price}, like new members, for good. Together they will pay {less} less a month. After our fee that is about {lessForHost} less for you. They are told by email.",
  changeNothingForMembers: "Nothing changes for the people who are already members: they keep their time, and their price only ever goes down.",
  changeNothingForOthers: "Nothing changes for your other members: they keep their time, and their price only ever goes down.",
  changeRunningMonth: "A month that is already running, held or being paid for never changes.",

  // ---- What a host is told after a step (the website shows it above Hosting).
  savedSwitchedOff: "Your membership is switched off. Nothing new can start; months that have started go on to their end.",
  pausedAfterMonth: "Done. They keep the month they paid for and are paused when it ends. They were told by email. You can undo this until then.",
  /** The pause is saved, and how it stands could not be read afterwards. */
  pausedNotRead: "Done. Their renewal is stopped, and they were told by email. Your member list shows how it stands.",
  pausedAtOnce: "Done. They had no month that had started, so their open payment was cancelled and they are paused now. They were told by email. They can resume when there is room.",
  undone: "Your pause was undone. They were told by email.",
  ended: "The membership has ended. Their upcoming member calls are cancelled and the time they had not used is paid back to their card. They were told by email.",
  tookBackKept: "The offer was taken back. They go on with the time they had. They were told by email.",
  tookBackPaused: "The offer was taken back. They are paused when this month ends. They were told by email.",
  lessSent: "Offered. They were told by email.",
  moreSent: "Offered. They were told by email. Nothing changes unless they accept.",
  moreTookBack: "The offer was cancelled. They were told by email.",

  // ---- Only the phone app says these.
  // What its questions before a pause say. (The question before "End membership" is the website's own: `endAsk`.)
  /** After the sentence about a payment that is still open ("Pausing them cancels that payment and pauses them at once."). */
  pauseNowStands: "You cannot undo this. They can resume by themselves when there is room.",
  appPauseAfterMonth: "They keep the month they paid for and are paused when it ends.",
  /** Where the member has an offer of less time they have not answered: the pause closes it for good. */
  pauseClosesOffer: "This also takes back the smaller time you offered them, and \"Undo\" does not bring that offer back.",
  pauseClosesMore: "This also cancels your offer of more time, and \"Undo\" does not bring that offer back.",
  // What a host is told after a step, kept to what the record says at that moment.
  appPausedNow: "They are paused now.",
  appPausedAfterMonth: "Their renewal is stopped. They are paused when this month ends.",
  /** The pause is saved, and how it stands could not be read afterwards. */
  appRenewalStopped: "Their renewal is stopped.",
  appUndone: "Your pause was undone.",
  appEnded: "The membership has ended.",
  appTookBackKept: "The offer was taken back. They go on with the time they had.",
  appTookBackPaused: "The offer was taken back. They are paused when this month ends.",
  /** What was typed is not a price in whole cents: what it was taken as, said before anything is saved. */
  priceTakenAs: "The price you typed is taken as {price} per hour.",
} as const;
export type HostMembershipTerms = typeof HOST_MEMBERSHIP_TERMS;

/** What only the website's pages of a host's membership say: the ways around, and the browser tab's title. The door for the phone apps never reads it. */
export const HOST_MEMBERSHIP_WEB_WORDS = {
  /** Under her offer, while it is on: the way to her list of people. */
  inviteSomeone: "Invite someone I have had a call with",
  /**
   * Under the choice "Hidden" of "My page", on the website only (the founder, 1 January 2027: "Nobody can find my
   * page" is not the whole truth, her members still open it and book her). The phone apps keep the line of the
   * area "host-profile", which names no membership.
   */
  hiddenPageLine: "Only my members can open my page and book me. Calls already booked still happen.",
} as const;
export type HostMembershipWebWords = typeof HOST_MEMBERSHIP_WEB_WORDS;

/**
 * What a host's own step is refused with where the step itself refuses. Each is thrown, or answered by the phone
 * apps' door, as a `MembershipError` made from its entry, so that whoever catches it says it in the reader's
 * language (`refusalSaid`, `refuseWith`). Nothing was changed. Only the server says it.
 */
export const HOST_MEMBERSHIP_REFUSALS = {
  /** "End membership" that did not come from the "yes" of its question. */
  confirmFirst: "Nothing was ended. Press \"End membership\" and answer the question first.",
  /** Taking an offer back without saying which way, or without the offer it is about. */
  chooseHow: "Choose whether to keep them at their time or to pause them after this month. Nothing was changed.",
  /** "Save this change" without the values the page before it showed. */
  lookAtChangeAgain: "This change could not be read. Nothing was saved. Please look at it again.",
} as const;
export type HostMembershipRefusals = typeof HOST_MEMBERSHIP_REFUSALS;
