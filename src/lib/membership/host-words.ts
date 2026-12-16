/**
 * The sentences a host reads about her own membership and her members
 * (plans/45-phone-apps/13b-a-hosts-memberships.md): the "Membership" part of Hosting, the page
 * that shows a change before it is saved, and what she is told after each button. One set for the
 * website's three files (src/app/host/membership.tsx, src/app/host/membership/page.tsx,
 * src/app/host/membership-actions.ts) and for the phone app, which is sent the same ones.
 * Plain words and plain logic: nothing here reads anything.
 *
 * A sentence that stresses some words, or names an exact moment, is given in parts: the website
 * writes a moment in the browser's time zone, the phone in its own.
 *
 * Not here: the refusals of the money functions (offers.ts, ending.ts, join.ts), which reach a
 * host as they are; a member's own sentences (member-words.ts: its reasons for a pause say "you
 * cancelled it", and are never a host's); and the website's own ways around, which stay on its
 * pages (the two links to Contacts, the link back to Hosting, the browser tab's title).
 *
 * At the end, apart: the few sentences that are the phone app's alone (HOST_APP_WORDS). The
 * website says none of them, and none of its own sentences was changed for them.
 */
import type { Part } from "@/lib/booking/book-words";
import { formatMoney } from "@/lib/payments/access";
import { timeWords } from "./rules";

const time = (at: Date): Part => ({ time: at.toISOString() });
const bold = (words: string): Part => ({ bold: words });
const people = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Why a host cannot offer a membership, where the form would be. */
export type CannotOffer = "no_page" | "free_calls" | "payouts";

/**
 * Whether a member's month renews, as their row says it. Said as it is: a renewal that a stop,
 * the founder's switch or an unanswered offer stands in the way of is never promised.
 */
export type Renewal = "stopped" | "not_open" | "offer" | "renews";

const RENEWAL: Record<Renewal, string> = {
  stopped: ", and does not renew.",
  not_open: ". It does not renew while memberships are not open.",
  offer: ". It renews then only if they accept the smaller time you offered; otherwise it is paused.",
  renews: ", and renews then.",
};

/** What the page that shows a change is about: switching the membership off, changing it, or offering it for the first time. */
export type ChangeKind = "switch_off" | "change" | "first_offer";

export const HOST_WORDS = {
  // ---- The "Membership" part of Hosting.
  title: "Membership",
  /** Memberships were never opened for this host: this, and nothing else. */
  notOpenYet: "Memberships are not open yet.",
  intro: "You can offer a membership to people of your choice that you have had a call with. A member pays a fixed amount each month for a set amount of talk time, at a price you set. Members book their calls without needing approval. You can also open time slots just for your members.",
  /** The founder's switch is off while she has a membership or members. */
  notOpenNow: "Memberships are not open at the moment. Months that have started go on, and you can still look after your members below. Nothing new can start: no invitations, and nobody can join, resume or renew.",

  // ---- How her offer stands.
  offerOn: (monthlyCents: number, minutes: number, pricePer15Cents: number, regularMonthCents: number | null): Part[] => [
    bold("Your membership is on."),
    ` Members pay ${formatMoney(monthlyCents)} a month for ${timeWords(minutes)} (${formatMoney(pricePer15Cents)} per 15 minutes).${regularMonthCents === null ? "" : ` Your regular price for ${timeWords(minutes)} is ${formatMoney(regularMonthCents)}.`}`,
  ],
  offerOff: "Your membership is switched off. Nobody can be invited, join or resume.",
  /** `placesLeft` is said only while her offer is on. */
  room: (hoursMinutes: number, promisedMinutes: number, placesLeft: number | null) =>
    `Your weekly hours offer ${timeWords(hoursMinutes)} a month. Your members and invitations use ${timeWords(promisedMinutes)}.${placesLeft === null ? "" : ` Room for ${placesLeft} more ${placesLeft === 1 ? "member" : "members"}.`}`,
  cannotOffer: {
    no_page: "Set up your host page first.",
    free_calls: "A host whose calls are free cannot offer a membership.",
    payouts: "Your payout account must be ready before you can offer a membership.",
  } satisfies Record<CannotOffer, string>,

  // ---- The form that asks what a change would do.
  formOn: "Offer a membership",
  formPrice: (regularPricePer15Cents: number | null) => `Member price per 15 minutes, in US dollars${regularPricePer15Cents ? ` (your regular price is ${formatMoney(regularPricePer15Cents)}; it cannot be more)` : ""}`,
  formTime: "Time included each month",
  /** Under the two fields: the way to her calendar, where the box for new hours opens with "Members only" chosen (the founder, 14 December 2026). */
  memberHoursAdd: "Add hours just for members",
  memberHoursNow: (weeklyMinutes: number) => `You have ${timeWords(weeklyMinutes)} a week just for members.`,
  formButton: "See what this changes",
  formSmall: "Nothing is saved yet: the next page shows what the change does, with numbers, and asks you to confirm.",

  // ---- Her open invitations, counted. (Seeing them and taking one back is on the Contacts page.)
  invitations: (n: number) => `${n} open ${n === 1 ? "invitation" : "invitations"}.`,

  // ---- Her members.
  membersTitle: "Your members",
  noMembers: "No members yet.",
  /** Where a member's account no longer gives a name. */
  aMember: "A member",
  pausedMark: "Paused",
  /** Drawn as the day alone, without the hour, on the website and in the apps (the founder, 16 December 2026). */
  memberSince: (since: Date): Part[] => ["Member since ", time(since), "."],
  /** The member's own time and price, which may be an older one than her offer's. */
  ownTerms: (minutes: number, pricePer15Cents: number) => `${timeWords(minutes)} a month at ${formatMoney(pricePer15Cents)} per 15 minutes.`,
  /** Paused. With an account: never which of the two, and never why. For every other pause the host is given no reason. */
  memberPaused: (withAccount: boolean) =>
    `Paused: they pay nothing and have no member time. ${withAccount ? "It was paused because one of the two accounts was paused; they can resume by themselves once that is over and there is room." : "They can resume by themselves when there is room."} If you do not want them to come back, end the membership.`,
  atCardStep: "Is at the card step right now.",
  unpaid: "Their monthly payment did not go through. They have no member time until it does; it is tried again, and given up after 7 days. Pausing them cancels that payment and pauses them at once.",
  beingTaken: "Their payment for the next month is being taken right now. Pausing them now cancels that payment and pauses them at once.",
  timeLeft: (minutesLeft: number, endsAt: Date, renewal: Renewal): Part[] => [`${timeWords(minutesLeft)} left this month. The month ends on `, time(endsAt), RENEWAL[renewal]],
  theyCancelled: "They cancelled: their membership is paused when this month ends.",
  offerSwitchedOff: "You switched your membership off during this month, so it does not renew unless they choose to keep it once it is on again.",
  saidNo: "They said \"No thanks\" to the smaller time you offered. That stands: their membership is paused when this month ends, and they can resume later.",
  youPaused: "You chose \"Pause after this month\".",
  undo: "Undo",
  /** Beside "Undo" while the member's own cancelling, or the stop from her switching the membership off, is there too. */
  undoOtherStop: "(Undoing your pause does not bring the renewal back while the other stop is there.)",
  offered: (offeredMinutes: number) => `You offered them ${timeWords(offeredMinutes)} a month instead. They have not answered yet.`,
  takeBackKeep: "Take the offer back and keep them at their time",
  takeBackPause: "Take it back and pause them after this month",
  // ---- An offer of more time to one member (plans/133).
  // Her own "Offer less time", for a member who has more than her membership's time (plans/134).
  lessButton: "Offer less time",
  lessSend: "Yes, offer",
  lessWhat: "If they say no, or do not answer before their month ends, they are paused when it ends.",
  lessSent: "Offered. They were told by email.",
  moreButton: "Offer more time",
  moreLabel: "Time a month",
  moreChoice: (minutes: number, monthlyCents: number) => `${timeWords(minutes)}, ${formatMoney(monthlyCents)} a month`,
  moreSend: "Offer",
  moreWhat: "They pay the new amount from their next month, if they accept.",
  moreNoRoom: "Your open hours have no room for more time. Add hours first.",
  moreOffered: (offeredMinutes: number, minutesNow: number) => `You offered them ${timeWords(offeredMinutes)} a month instead of ${timeWords(minutesNow)}. They have not answered yet.`,
  moreTakeBack: "Cancel offer",
  pauseAfterMonth: "Pause after this month",
  /** The same button for a member whose month is still to be paid: the open payment is cancelled, and they are paused at once. */
  pauseNow: "Pause now",
  end: "End membership",
  /**
   * The question before "End membership", on the website and in the apps (the founder, 16 December 2026: a pop-up,
   * "Are you sure you want to…", in place of the tick "End it for good"). `name` is the member as the list names
   * them; null where the list says "A member". It names the member, so that the "yes" is for that row and no other.
   */
  endAskTitle: (name: string | null) => `Are you sure you want to end ${name === null ? "this member's" : `${name}'s`} membership?`,
  endAsk: "Their upcoming member calls would be cancelled, and their unused time paid back to their card. This cannot be undone.",
  endAskNo: "Not yet",

  // ---- The page that shows a change before it is saved.
  cannotSaveTitle: "This cannot be saved",
  /** What was typed is no price and no time at all. */
  enterPriceAndTime: "Enter a member price and choose a time.",
  nothingChanged: "Nothing was changed.",
  changeTitle: (kind: ChangeKind) => (kind === "switch_off" ? "Switch your membership off?" : kind === "change" ? "Change your membership?" : "Offer this membership?"),
  nothingToSave: "This is your membership as it is now. There is nothing to save.",
  /** What switching the membership off does, point by point. Each number is of memberships. */
  offPoints: (input: { invitationsTakenBack: number; renewalsStopping: number; pausedAtOnce: number }): Part[][] => [
    [bold("Nobody can be invited, join or resume"), " while your membership is off."],
    ...(input.invitationsTakenBack > 0 ? [[`${people(input.invitationsTakenBack, "open invitation is", "open invitations are")} taken back, and the people are told.`]] : []),
    ...(input.renewalsStopping > 0
      ? [[`${people(input.renewalsStopping, "member keeps", "members keep")} the month they paid for (also one whose money is still only held) and can use it to its end. Their renewal is stopped: they are paused when the month ends, and they are told by email.`]]
      : []),
    ...(input.pausedAtOnce > 0 ? [[`${people(input.pausedAtOnce, "member whose payment was", "members whose payments were")} still open: that payment is cancelled and they are paused at once.`]] : []),
    ["Switching it on again later charges nobody by itself: a member whose month is still running can choose to keep their membership, and a paused member can resume."],
  ],
  /**
   * What offering the membership, or changing its price or time, does, point by point.
   * `loweredFromPer15Cents` is the price the members who will pay less pay now, when it is the
   * same for all of them; `paying` is every member who pays, those among them too.
   */
  changePoints: (input: {
    monthlyCents: number;
    minutes: number;
    pricePer15Cents: number;
    regularMonthCents: number | null;
    newInvitations: boolean;
    invitationsTakenBack: number;
    lowered: number;
    loweredFromPer15Cents: number | null;
    lessPerMonthCents: number;
    lessForHostCents: number;
    paying: number;
  }): Part[][] => [
    [
      bold(`Members pay ${formatMoney(input.monthlyCents)} a month for ${timeWords(input.minutes)}`),
      ` (${formatMoney(input.pricePer15Cents)} per 15 minutes).${input.regularMonthCents === null ? "" : ` Your regular price for ${timeWords(input.minutes)} is ${formatMoney(input.regularMonthCents)}.`}`,
    ],
    ...(input.newInvitations ? [["New invitations get this price and time."]] : []),
    ...(input.invitationsTakenBack > 0 ? [[`${people(input.invitationsTakenBack, "open invitation is", "open invitations are")} taken back, because they were for the membership as it was, and the people are told. You can invite those people again.`]] : []),
    ...(input.lowered > 0
      ? [
          [
            `${people(input.lowered, "member pays", "members pay")} ${input.loweredFromPer15Cents !== null ? `${formatMoney(input.loweredFromPer15Cents)} per 15 minutes` : "more than this per 15 minutes"} now. From their next month they will pay ${formatMoney(input.pricePer15Cents)}, like new members, for good. Together they will pay ${formatMoney(input.lessPerMonthCents)} less a month. After our fee that is about ${formatMoney(input.lessForHostCents)} less for you. They are told by email.`,
          ],
        ]
      : []),
    ...(input.paying > input.lowered ? [[`${input.lowered === 0 ? "Nothing changes for the people who are already members" : "Nothing changes for your other members"}: they keep their time, and their price only ever goes down.`]] : []),
    ["A month that is already running, held or being paid for never changes."],
  ],
  save: "Save this change",
  doNotChange: "Do not change anything",

  // ---- What a host is told after a step (the website shows it above Hosting).
  savedSwitchedOff: "Your membership is switched off. Nothing new can start; months that have started go on to their end.",
  saved: "Your membership was saved.",
  /** Saved as off while it was off already. */
  savedStillOff: "Saved.",
  pausedAfterMonth: "Done. They keep the month they paid for and are paused when it ends. They were told by email. You can undo this until then.",
  /** The pause is saved, and how it stands could not be read afterwards. */
  pausedNotRead: "Done. Their renewal is stopped, and they were told by email. Your member list shows how it stands.",
  pausedAtOnce: "Done. They had no month that had started, so their open payment was cancelled and they are paused now. They were told by email. They can resume when there is room.",
  undone: "Your pause was undone. They were told by email.",
  ended: "The membership has ended. Their upcoming member calls are cancelled and the time they had not used is paid back to their card. They were told by email.",
  /** "End membership" that did not come from the "yes" of its question. */
  confirmFirst: "Nothing was ended. Press \"End membership\" and answer the question first.",
  tookBackKept: "The offer was taken back. They go on with the time they had. They were told by email.",
  tookBackPaused: "The offer was taken back. They are paused when this month ends. They were told by email.",
  moreSent: "Offered. They were told by email. Nothing changes unless they accept.",
  moreTookBack: "The offer was cancelled. They were told by email.",
  wrong: "Something went wrong. Nothing was changed. Please try again.",
} as const;

/**
 * The sentences that are the phone app's alone (plans/45-phone-apps/13b-a-hosts-memberships.md,
 * second piece). Three kinds:
 *
 * - How her offer stands where the apps offer nothing ("on, but nothing is bought in the app" and
 *   "off"): that it is on, off or not there, and no price and no time of it. A member's own terms
 *   stay on their row.
 * - The questions the app asks once more. The website asks with a tick, or not at all.
 * - What is said after a step, kept to what the record says at that moment. The website's
 *   sentences also say that calls were cancelled, time was paid back and an email was sent; all of
 *   that follows the step and is not certain when the step answers.
 */
export const HOST_APP_WORDS = {
  // ---- How her offer stands, where the apps offer nothing.
  offerOn: "Your membership is on.",
  offerOff: "Your membership is switched off.",
  noOffer: "You do not offer a membership.",
  /** The app reads what is stored about her payout account and asks Stripe nothing: said as what was last known. */
  payoutsLastKnown: "Your payout account was not ready when it was last checked. It must be ready before you can offer a membership.",

  // ---- The questions.
  // (The question before "End membership" is the website's own: `HOST_WORDS.endAskTitle` and `endAsk`.)
  surePauseNowTitle: "Pause now?",
  /** After the website's own sentence about a payment that is still open ("Pausing them cancels that payment and pauses them at once."). */
  pauseNowStands: "You cannot undo this. They can resume by themselves when there is room.",
  surePauseTitle: "Pause after this month?",
  pauseAfterMonth: "They keep the month they paid for and are paused when it ends.",
  /** Where the member has an offer of less time they have not answered: the pause closes it for good. */
  pauseClosesOffer: "This also takes back the smaller time you offered them, and \"Undo\" does not bring that offer back.",
  pauseClosesMore: "This also cancels your offer of more time, and \"Undo\" does not bring that offer back.",

  // ---- What a host is told after a step.
  pausedNow: "They are paused now.",
  pausedAfterMonth: "Their renewal is stopped. They are paused when this month ends.",
  /** The pause is saved, and how it stands could not be read afterwards. */
  renewalStopped: "Their renewal is stopped.",
  undone: "Your pause was undone.",
  ended: "The membership has ended.",
  tookBackKept: "The offer was taken back. They go on with the time they had.",
  tookBackPaused: "The offer was taken back. They are paused when this month ends.",

  // ---- Refusals of the app's own addresses. Nothing was changed.
  /** The month, or what pausing would do to it, is no longer what the host was shown. */
  movedOn: "This member's month has moved on since you looked. Nothing was changed. Please look again.",
  /** Taking an offer back without saying which way, or without the offer it is about. */
  chooseHow: "Choose whether to keep them at their time or to pause them after this month. Nothing was changed.",
  /** "Save this change" without the values the page before it showed. */
  lookAtChangeAgain: "This change could not be read. Nothing was saved. Please look at it again.",

  // ---- The page that shows a change before it is saved.
  /** What was typed is not a price in whole cents: what it was taken as, said before anything is saved. */
  priceTakenAs: (pricePer15Cents: number) => `The price you typed is taken as ${formatMoney(pricePer15Cents)} per 15 minutes.`,
} as const;
