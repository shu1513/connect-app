/**
 * The sentences a member reads about their own membership (plans/45-phone-apps/13-memberships.md,
 * decisions 5, 6, 8 and 11): the membership's page, the invitation, the card step, resuming, and
 * paying a month that did not go through. One set for the website's pages
 * (src/app/memberships/[id]/, src/app/h/[handle]/membership/) and for the phone app, which is
 * sent them. Plain words and plain logic: nothing here reads anything.
 *
 * A sentence that stresses some words, or names an exact moment, is given in parts: the website
 * writes a moment in the browser's time zone, the phone in its own.
 *
 * Not here: the sentences a person agrees to before joining (wording.ts, which has their
 * version), and what "Cancel within 14 days" answers when it refuses or cannot be finished yet
 * (fourteen-days.ts, beside the rules: the website and the phone app both get those from there).
 * What that button is called and what it does is here since
 * plans/45-phone-apps/13c-cancelling-within-14-days.md, moved from the website's page.
 */
import type { Membership, MembershipMonth, MembershipRefund } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { MEMBER_END_NOW_RULE } from "@/lib/booking/rules";
import { APP_NAME } from "@/lib/home/app-name";
import { formatMoney } from "@/lib/payments/access";
import { SUPPORT_EMAIL } from "@/lib/terms";
import type { OwnFourteenDays } from "./fourteen-days";
import { ACCOUNT_PAUSE, HOST_CALLS_PAUSE, isFrozen, keepsOwnPrice, timeWords } from "./rules";

const time = (at: Date): Part => ({ time: at.toISOString() });
const bold = (words: string): Part => ({ bold: words });

/** Why a membership is paused, after "Paused, because". (emails.ts says the same to both people by email.) */
export const PAUSED_WHY: Record<string, string> = {
  // Never which of the two, and never why that account was paused.
  [ACCOUNT_PAUSE]: "one of the two accounts was paused",
  // Never why she is not taking calls (plans/99-host-misses-calls.md, rule 12).
  [HOST_CALLS_PAUSE]: "the host is not taking calls at the moment",
  payment: "the monthly payment did not go through",
  cancel_now: "you cancelled it",
  member: "you cancelled it, and the month you paid for has ended",
  host: "the host paused it",
  // Said as what happened, not as how things stand now: the membership may be on again by the time this is read.
  offer_off: "the host switched the membership off",
  switch: "memberships are not being renewed at the moment",
  no_room: "the host's hours no longer have room for it",
  offer: "the offer of less time was not accepted",
  hold_lost: "your bank released the hold on your card before the payment was taken",
  card_step: "the card step was not finished in time",
};

/** Why a month was not charged, after "Nothing was charged, because". */
const NOT_CHARGED: Record<string, string> = {
  cancel_now: "you chose \"Cancel now\"",
  // (A month is given up after 7 days without a payment, and also when the member or the host cancels while its payment is still open.)
  given_up: "its payment did not go through, or was cancelled before it did",
  ending: "the membership ended",
  account_paused: "the membership was paused with one of the two accounts",
  card_step: "the card step was not finished in time",
  no_room: "the host's hours had no room",
  hold_lost: "your bank released the hold before it was taken",
  cancelled_at_stripe: "the payment was cancelled",
  offer_off: "the host had switched the membership off",
  switch: "memberships were not being renewed",
  // (The apps' switch was turned while a card step begun in a phone app was still open: membership/app-switch.ts.)
  app_switch: "the card step was not finished in the app",
};

/**
 * Where money that goes back to a member's card stands, line by line (decision 11):
 * - "owed": written down, and not sent to the bank yet;
 * - "on_its_way": the bank has it and has not finished;
 * - "paid": the bank says it is paid. Nothing else is ever called paid, but for a line the founder closed by hand
 *   because it could not go to the card (`byHand`): its sentence says which of the two ways (MEMBER_WORDS.payBack);
 * - "waiting": it could not be sent: a try failed at the bank, or the month's payment is disputed
 *   with the member's bank, which freezes it. It is tried again by itself, and a person at Connect
 *   is shown it. Also one whose tries ended for good (`stoppedAt`): that one is paid by hand, and
 *   its sentence says so (MEMBER_WORDS.payBack).
 */
export type PayBackState = "owed" | "on_its_way" | "paid" | "waiting";
export function payBackState(line: Pick<MembershipRefund, "status" | "lastFailedAt">, month: { dispute: string }): PayBackState {
  if (line.status === "done") return "paid";
  if (line.status === "at_stripe") return "on_its_way";
  return line.lastFailedAt || isFrozen(month) ? "waiting" : "owed";
}

/** A request to cancel within 14 days that is on record: the day it counts from, and whether it came in writing (fourteen-days.ts). */
type FourteenAsked = NonNullable<OwnFourteenDays["asked"]>;
/** How every sentence about such a request begins: the member's own press, or a request that reached Connect in writing. */
const fourteenAsked = (asked: FourteenAsked) => (asked.inWriting ? `Your request to cancel within 14 days reached us on ${asked.day} (UTC), in time, ` : `You pressed "Cancel within 14 days" on ${asked.day} (UTC), in time, `);

export const MEMBER_WORDS = {
  // ---- What it is called.
  /** The website's heading. */
  title: (hostName: string) => `Your membership with ${hostName}`,
  /** The phone app's name for it, wherever the app names a membership (decision 5): what it is, and no benefit beside it. */
  appName: (hostName: string) => `Membership: monthly talk time with ${hostName}`,
  /** Where the host can no longer be named as this member may see her. */
  yourHost: "your host",

  // ---- An invitation, on the membership's own page.
  invitedOpen: (hostName: string, until: Date): Part[] => [`${hostName} has invited you. The invitation is open until `, time(until), "."],
  seeInvitation: "See the invitation",
  /**
   * The box that shows an invitation once, in the middle of the screen, on the website and in the app
   * (plans/124-invite-after-a-call.md): its title is `inviteTitle`, its button `seeInvitation`.
   */
  popWhat: (hostName: string, monthlyCents: number, minutes: number, until: Date): Part[] => [
    `${formatMoney(monthlyCents)} a month for ${timeWords(minutes)} of talk time with ${hostName}. The invitation is open until `,
    time(until),
    ". Nothing is charged unless you join.",
  ],
  popNotNow: "Not now",
  invitationOver: "The invitation has run out. You are not a member, and nothing was charged.",

  // ---- At the card step.
  joining: "You are at the card step: you are not a member until your card is entered and the first month is held on it.",
  goToCardStep: "Go to the card step",

  // ---- A month that has started.
  troubled: (endsAt: Date): Part[] => [
    "There is a problem with this month's payment, and we are looking into it. Until it is settled, this month's time cannot be booked. You do not need to do anything; we will write to you. The month runs until ",
    time(endsAt),
    ".",
  ],
  timeLeft: (minutesLeft: number, endsAt: Date, pricePer15Cents: number): Part[] => [bold(`${timeWords(minutesLeft)} left this month`), ", until ", time(endsAt), `. Your price is ${formatMoney(pricePer15Cents)} per 15 minutes.`],
  frozen: "This month is frozen, because its payment is disputed with your bank. Until that is settled its time cannot be booked, used or paid back.",
  held: (totalCents: number, takenBy: Date | null): Part[] => [
    `This month's ${formatMoney(totalCents)} is `,
    bold("held on your card, not yet taken"),
    ". It is taken when you make your first booking of the month",
    ...(takenBy ? [", or on ", time(takenBy), ", whichever comes first"] : []),
    ".",
  ],
  cannotBook: (hostName: string) => `No new bookings can be made at the moment, because ${hostName}'s page is being checked. Your membership, your time and your receipts stay as they are.`,
  /** The host is paused for missed calls (plans/99-host-misses-calls.md). Never why. */
  hostNotTakingCalls: (hostName: string, endsAt: Date): Part[] => [
    bold(`${hostName} is not taking calls at the moment`),
    `, so you cannot book for now. If ${hostName} takes calls again before `,
    time(endsAt),
    ", you can use your time as before. Whatever you have not used by then goes back to your card.",
  ],
  /** She takes calls again, in a month in which she was paused: what is not used still goes back. */
  unusedGoesBack: (hostName: string, endsAt: Date): Part[] => [`${hostName} was not taking calls for part of this month. So whatever you have not used by `, time(endsAt), " goes back to your card."],
  noNextWhileNotTaking: (hostName: string) => `No new month is charged while ${hostName} is not taking calls. If that is still so when this month ends, your membership is paused then, and you can resume once ${hostName} takes calls again.`,
  book: "Book a call with your membership",

  // ---- Whether it renews.
  nextTitle: (stopped: boolean) => (stopped ? "It does not renew" : "Your next payment"),
  notRenewing: "Memberships are not being renewed at the moment. If that is still so when this month ends, yours is paused then and nothing is charged.",
  renewsIfAccepted: (hostName: string) => `Your membership renews on that day only if you accept the smaller time ${hostName} offered (below). Otherwise it is paused then.`,
  nextPayment: (nextCents: number, timeAMonth: string, price: string) => `${formatMoney(nextCents)} for ${timeAMonth}, at ${price} per 15 minutes, is held on your card when this month ends.`,
  /** "You cancelled. Your membership **ends on <the day>** and is then paused. …": the stressed words take the day with them. */
  youCancelled: { before: "You cancelled. Your membership ", stress: "ends on ", after: " and is then paused. Until then nothing changes: your bookings stay, and the time you have left can still be booked and used. No new month is charged." },
  offerSwitchedOff: (hostName: string) => `${hostName} switched the membership off during this month, so it does not renew. Once it is on again, "Keep my membership" brings your renewal back.`,
  saidNo: (hostName: string) => `You said "No thanks" to the smaller time ${hostName} offered, so your membership is paused when this month ends. You can resume it later when there is room.`,
  hostPaused: (hostName: string) => `${hostName} has paused your membership after this month. Only ${hostName} can take that back. You can resume by yourself afterwards, when there is room.`,

  // ---- "Keep my membership".
  keepClosed: (hostName: string, offerOn: boolean) =>
    `"Keep my membership" is not open at the moment, because ${!offerOn ? `${hostName} is not offering a membership right now` : "memberships are not being renewed at the moment"}. If that changes before this month ends, the button is here again. Otherwise your membership is paused then, and you can resume it later.`,
  keepButton: "Keep my membership",
  keepNothingCharged: "Nothing is charged at that moment.",
  keepOwnOnly: "It takes back your own cancelling only: your membership stays set to pause when this month ends, for the reason above.",
  /** Beside `keepOwnOnly`, where a next month would cost more than this one (the member accepted more time): the amount the button stands for is said, plans/133. */
  keepWouldCost: (nextCents: number, timeAMonth: string) => `A next month would cost ${formatMoney(nextCents)} for ${timeAMonth}.`,
  keepNext: (nextCents: number, timeAMonth: string, endsAt: Date, hostName: string): Part[] => [`Your next payment would be ${formatMoney(nextCents)} for ${timeAMonth}, on `, time(endsAt), `. It needs room in ${hostName}'s hours for your next month.`],

  // ---- Cancelling.
  cancelTitle: "Cancel membership",
  cancelIntro: (price: string, timeAMonth: string, hostName: string) => `Your price of ${price} per 15 minutes and your ${timeAMonth} a month are yours while your membership goes on. If you cancel and come back later, you get ${hostName}'s membership as it is then.`,
  cancelAtEnd: "Cancel at the end of the month",
  cancelNow: "Cancel now, nothing is charged",
  cancelAtEndWhat: (endsAt: Date, held: boolean): Part[] => ["\"Cancel at the end of the month\" stops the renewal. Until ", time(endsAt), ` nothing changes; that day your membership is paused.${held ? " The amount held for this month is still taken: the month is yours." : ""}`],
  cancelNowWhat: (until: Date): Part[] => ["\"Cancel now\" lets the hold on your card go and pauses your membership today. Nothing is charged for this month. It is offered until ", time(until), ", and only while nothing has been booked from this month."],

  // ---- "Cancel within 14 days": a new membership, in its first 14 days (the rules are in fourteen-days.ts).
  fourteenButton: "Cancel within 14 days",
  /**
   * How the explanation beside the button begins: until the end of which day it is open (days are counted in UTC),
   * or, with a request on record that is not finished, the day that request counts from.
   */
  fourteenFor: (lastDay: string, asked: FourteenAsked | null, /** Where the button is, for a screen that does not have it itself (the screen before deleting an account). */ place = "here") =>
    asked
      ? `${fourteenAsked(asked)}and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again ${place}.`
      : // The day as a person writes it, "Jan 5, 2027" (21 December 2026); "(UTC)" stays, because that is the calendar the day is counted in.
        `"Cancel within 14 days" is for a new membership, until the end of ${new Date(`${lastDay}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })} (UTC).`,
  /** The rest of the explanation: what the button does. `held`: this month's amount is only held on the card so far. */
  fourteenWhat: (hostName: string, held: boolean): Part[] => [
    "It ",
    bold("ends your membership at once, for good"),
    `: to come back you would need a new invitation from ${hostName}. ${
      held
        ? "If this month's amount is still only held on your card at that moment, it is let go and nothing is charged; if it has been taken by then, what you have not used goes back to your card."
        : "What you paid for this month goes back to your card, except for time you have used and for a call you cancelled late or missed that was already charged; those stay paid for at the member price."
    } Calls you have booked from your membership that are still to come are cancelled; one that has already begun is worked out as usual.`,
  ],
  /** A request on record that a rule stops for now (`blockedBy`, the rule's own sentence from fourteen-days.ts). No button is shown with it. */
  fourteenBlocked: (asked: FourteenAsked, blockedBy: string) => `${fourteenAsked(asked)}and it could not be finished yet. It is on record, so the 14 days cannot run out on it. ${blockedBy}`,

  // ---- Between two months.
  nextBeingStarted: (totalCents: number): Part[] => [bold("Your next month is being started."), ` ${formatMoney(totalCents)} is being held on your card right now. This page shows your time as soon as that is done; it usually takes less than a minute.`],
  monthEndedPausing: [bold("Your month has ended."), " Your membership is being paused, and no new month is charged. This page shows it in a moment."] as Part[],
  monthEndedRenewing: [bold("Your month has ended."), " Your next month is being started. This page shows your time as soon as that is done; it usually takes less than a minute."] as Part[],
  /** Beside "Cancel membership" while there is no month that has started: what the press does, as far as it is certain. */
  cancelBetweenOpenPayment: "If the payment is still open when you press this, it is cancelled, your membership is paused at once and nothing is charged for the new month. If it has gone through by then, the new month is yours, and your membership ends when that month is over.",
  cancelBetweenNotStarted: "If your next month has not started when you press this, no new month is charged and your membership is paused. If it has started by then, that month is yours, and your membership ends when it is over.",

  // ---- A monthly payment that did not go through.
  unpaid: (needsAction: boolean): Part[] => [bold("Your monthly payment did not go through."), ` ${needsAction ? "Your bank wants you to approve it yourself. " : ""}Until it does you have no member time and cannot book as a member.`],
  payNow: (totalCents: number) => `Pay now: ${formatMoney(totalCents)}`,
  unpaidUntil: (nextTryAt: Date | null, giveUpAt: Date): Part[] => [...(nextTryAt ? ["We also try your card again on ", time(nextTryAt), ". "] : []), "If no payment has gone through by ", time(giveUpAt), ", your membership is paused. Nothing is charged while it is paused."],
  cancelUnpaid: "If the payment is still open when you press this, it is cancelled, your membership is paused at once and nothing is charged. If it has gone through by then, that month is yours, and your membership ends when it is over.",

  // ---- Paused.
  /** `hostTakesCalls`: for a membership paused because the host was not taking calls, whether she is taking calls again by now. */
  paused: (reason: string | null, hostName: string, hostTakesCalls = true): Part[] =>
    reason === HOST_CALLS_PAUSE && hostTakesCalls
      ? [bold(`Paused, because ${hostName} was not taking calls for a while.`), ` It costs nothing and gives no member time. ${hostName} is taking calls again.`]
      : [
          bold(`Paused${reason && PAUSED_WHY[reason] ? `, because ${PAUSED_WHY[reason]}` : ""}.`),
          ` It costs nothing and gives no member time. ${reason === ACCOUNT_PAUSE ? "You can resume once that pause is over; we write to you then." : reason === HOST_CALLS_PAUSE ? `You can resume once ${hostName} takes calls again; we write to you then.` : hostTakesCalls ? `You can still book ${hostName} like any customer.` : `${hostName} is not taking calls at the moment.`}`,
        ],
  pausedResuming: (reason: string | null, hostName: string) =>
    reason === ACCOUNT_PAUSE || reason === HOST_CALLS_PAUSE
      ? `When you resume you come back with the time you had, at the price you had (or at ${hostName}'s member price of that day, if that is lower): you tick the box, enter a card, and a new month starts.`
      : keepsOwnPrice(reason)
        ? // A pause the member did not cause keeps the member's price (plans/134).
          `When you resume you get ${hostName}'s membership time of that day, at the price you had (or at ${hostName}'s member price of that day, if that is lower): you tick the box, enter a card, and a new month starts.`
        : `Resuming is like joining again: you get ${hostName}'s membership as it is then, tick the box, enter a card, and a new month starts.`,
  resumeButton: "Resume membership",
  cannotResume: "It cannot be resumed at the moment.",

  // ---- Ended.
  ended: (reason: string | null, hostName: string): Part[] => [
    bold(`Ended${reason ? `: ${reason}` : ""}.`),
    ` You are not charged for it again. It cannot be resumed or switched back on; coming back needs a new invitation from ${hostName}. Your receipts, and anything paid back, are below.`,
  ],

  // ---- A host's offer of less time.
  offerLinkOver: "The offer of less time that this link was for is no longer open: it was answered, taken back, or its time ran out. This page shows how your membership stands now.",
  offerTitle: (hostName: string) => `${hostName} offers you less time`,
  // Three short sentences under the title, which names the host (the founder, 15 December 2026: "a lot of text and not
  // worded in the most clear way"): what is offered against what they have, from when, and what a "no" means.
  // The pages write the moment as its day alone (the founder: "do you really need to say the exact time of 12:28 AM").
  offer: (offeredMinutes: number, ownMinutes: number, offeredCents: number, nextCents: number): Part[] => [`${timeWords(offeredMinutes)} a month for ${formatMoney(offeredCents)}, instead of ${timeWords(ownMinutes)} for ${formatMoney(nextCents)}, from your next month. This month does not change.`],
  // The founder's sentence (15 December 2026): the day is named, and what they can come back to.
  offerPause: (endsAt: Date): Part[] => ['With "No thanks" or no answer before ', time(endsAt), ", your membership pauses after this month."],
  /** `regularMinutes`: the time of the host's membership as it is now, which is what a resuming gives (rules.ts, resumeTerms); null while her membership is switched off. */
  offerSmall: (regularMinutes: number | null) => (regularMinutes ? `You can resume later at the regular ${timeWords(regularMinutes)} a month, if there is room.` : "You can resume later, if there is room."),
  // What the phone app asks before each answer is sent.
  offerAcceptSure: (offeredMinutes: number, offeredCents: number) => `${timeWords(offeredMinutes)} a month for ${formatMoney(offeredCents)}, from your next month.`,
  offerDeclineSure: (hostName: string) => `Your membership pauses when this month ends. ${hostName} cannot undo that.`,
  offerAccept: (offeredMinutes: number) => `Accept ${timeWords(offeredMinutes)} a month`,
  offerDecline: "No thanks",

  // ---- A host's offer of more time (plans/133).
  moreTitle: (hostName: string) => `${hostName} offers you more time`,
  // (The same three short sentences as the box for less time, above.)
  more: (offeredMinutes: number, ownMinutes: number, offeredCents: number, nextCents: number, from: Date): Part[] => [
    `${timeWords(offeredMinutes)} a month for ${formatMoney(offeredCents)}, instead of ${timeWords(ownMinutes)} for ${formatMoney(nextCents)}. It would start with your next month, on `,
    time(from),
    ". Nothing changes unless you accept.",
  ],
  moreAccept: (offeredMinutes: number) => `Accept ${timeWords(offeredMinutes)} a month`,
  /** What "Accept" asks once more: the amount, the day and the card. */
  moreSure: (hostName: string, offeredMinutes: number, offeredCents: number, from: Date): Part[] => ["From ", time(from), ` you pay ${formatMoney(offeredCents)} a month for ${timeWords(offeredMinutes)} with ${hostName}, on the card saved for this membership. Nothing is charged today.`],
  moreYes: "Yes, accept",
  moreDecline: "No thanks",

  // ---- The monthly receipts.
  receiptsTitle: "Monthly receipts",
  noReceipts: "Nothing has been charged.",
  receiptHead: (month: Pick<MembershipMonth, "number" | "startsAt" | "endsAt">): Part[] => [`Month ${month.number}`, ...(month.startsAt && month.endsAt ? [": ", time(month.startsAt), " to ", time(month.endsAt)] : [])],
  /** What the month was, and what became of its money. */
  receipt: (month: MembershipMonth): Part[] => {
    const paid = month.takenCents ?? 0;
    const what = `${timeWords(month.includedMinutes)} at ${formatMoney(month.pricePer15Cents)} per 15 minutes: ${formatMoney(month.totalCents)}. `;
    if (month.problem) return [`${what}This month's payment has a problem that we are looking into${paid > 0 ? `; ${formatMoney(paid)} was taken so far` : ""}.`];
    if (month.status === "given_up" || (month.status === "to_pay" && month.endedHow)) return [`${what}Nothing was charged${month.endedHow && NOT_CHARGED[month.endedHow] ? `, because ${NOT_CHARGED[month.endedHow]}` : ""}.`];
    if (month.status === "to_pay") return [`${what}Not paid yet.`];
    // When it is taken stands once, at the top of the page (the founder, 21 December 2026: less to read), not here again.
    if (month.status === "held") return [`${what}Held on your card, not yet taken.`];
    return [`${what}${formatMoney(paid)} paid`, ...(month.takenAt ? [" on ", time(month.takenAt)] : []), "."];
  },
  /**
   * Where a paid month's money is, place by place. Every figure is the month's own. The last one adds up everything
   * that is still to be paid back, also what is only owed or could not be sent yet: so it is not said to be "on its
   * way". How each amount stands is said line by line under it (`payBack`).
   */
  receiptPlaces: (month: Pick<MembershipMonth, "usedCents" | "setAsideCents" | "freeCents" | "expiredCents" | "paidBackCents" | "toPayBackCents">, payBacks: Array<Pick<MembershipRefund, "amountCents" | "byHand">> = []) => {
    // What was closed as not owed was never paid (plans/127-paid-by-hand.md): the month's books count it with "paid
    // back", and the member is not told that it was.
    const notOwedCents = Math.min(month.paidBackCents, payBacks.filter((line) => line.byHand === "not_owed").reduce((sum, line) => sum + line.amountCents, 0));
    return `Used on calls: ${formatMoney(month.usedCents)}. Set aside for booked calls: ${formatMoney(month.setAsideCents)}. Not used yet: ${formatMoney(month.freeCents)}. Expired: ${formatMoney(month.expiredCents)}. Paid back: ${formatMoney(month.paidBackCents - notOwedCents)}${
      month.toPayBackCents > 0 ? `, and ${formatMoney(month.toPayBackCents)} is still to be paid back` : ""
    }.${notOwedCents > 0 ? ` Closed with nothing paid: ${formatMoney(notOwedCents)}.` : ""}`;
  },
  receiptFrozen: "This month's payment is disputed with your bank, so nothing of it moves until that is settled.",
  /**
   * One amount that goes back to the card, with where it stands (decision 11). "Paid back" is said only for a line the
   * bank has called paid. A line that could not be sent says so (the website's page had no sentence for that before
   * plans/45-phone-apps/13-memberships.md: it read "is being paid back" like any other).
   */
  payBack: (line: Pick<MembershipRefund, "amountCents" | "reason" | "finishedAt"> & { stoppedAt?: Date | null; byHand?: string | null }, state: PayBackState): Part[] => {
    const amount = formatMoney(line.amountCents);
    // Closed by the founder, because it could not go to the card (plans/127-paid-by-hand.md): paid another way, or
    // not owed after all. Neither is said to have gone to the card. (One that is not owed is said without the line's
    // reason: those sentences promise a payment, "... is paid back.")
    if (state === "paid" && line.byHand === "paid") return [`${amount} paid back to you`, ...(line.finishedAt ? [" on ", time(line.finishedAt)] : []), `. It could not go to your card, so ${APP_NAME} paid it another way. ${line.reason}`];
    if (state === "paid" && line.byHand === "not_owed") return [`${amount} was to be paid back to you. ${APP_NAME} closed this`, ...(line.finishedAt ? [" on ", time(line.finishedAt)] : []), ` with nothing paid: it is not owed any more. If that is wrong, write to ${SUPPORT_EMAIL}.`];
    if (state === "waiting" && line.stoppedAt) return [`${amount} is to be paid back to you, and it could not be paid to your card. ${APP_NAME} will write to you about another way to pay it. ${line.reason}`];
    if (state === "waiting") return [`${amount} is to be paid back to your card, and could not be sent yet. We keep trying and are looking into it; you do not need to do anything. ${line.reason}`];
    if (state === "paid") return [`${amount} paid back to your card`, ...(line.finishedAt ? [" on ", time(line.finishedAt)] : []), `. ${line.reason}`];
    return [`${amount} is being paid back to your card. ${line.reason}`];
  },

  // ---- The invitation's own page.
  /** "Inner circle" (the founder, 14 December 2026): the person is let in. Written without "her" or "his": the app does not know which a host is. */
  inviteTitle: (hostName: string) => `You are invited to join ${hostName}'s inner circle`,
  inviteWhat: (hostName: string, until: Date | null): Part[] => [
    `A membership is a fixed amount each month, and that money is your talk time with ${hostName} at a lower price. Calls you book with it are booked at once.`,
    ...(until ? [" This invitation is open until ", time(until), ". Nothing is charged unless you join."] : []),
  ],
  inviteRanOutTitle: "This invitation has run out",
  inviteRanOut: (hostName: string) => `An invitation is open for 24 hours. Nothing was charged. If you would still like to join, ask ${hostName} to invite you again.`,
  openTimesTitle: (hostName: string) => `${hostName}'s next open times`,
  noOpenTimes: (hostName: string, canBook: boolean, notTakingCalls = false) =>
    canBook ? "There are no open times right now. New ones appear on their page." : notTakingCalls ? `${hostName} is not taking calls at the moment, so no times can be booked right now.` : `${hostName}'s page is being checked at the moment, so no times can be booked right now.`,
  join: "Join",
  joinSmall: "The next page asks for your card. Nothing is held before that.",

  // ---- What the membership is, beside the sentences a person agrees to (wording.ts).
  terms: (monthlyCents: number, minutes: number) => `${formatMoney(monthlyCents)} a month for ${timeWords(minutes)} of calls`,
  termsPrices: (pricePer15Cents: number, hostName: string, regularPer15Cents: number, regularMonthCents: number) =>
    `Your member price is ${formatMoney(pricePer15Cents)} per 15 minutes. ${hostName}'s regular price is ${formatMoney(regularPer15Cents)} per 15 minutes, so the same time would cost ${formatMoney(regularMonthCents)} the ordinary way.`,

  // ---- The card step of a first month.
  cardTitle: (hostName: string) => `Your membership with ${hostName}: your card`,
  cardWhat: (totalCents: number, minutes: number, hostName: string, over: boolean): Part[] => [
    bold(`${formatMoney(totalCents)} a month for ${timeWords(minutes)}`),
    ` of calls with ${hostName}.${over ? "" : " Enter your card: the first month's amount is then held on it, and your membership starts at that moment."}`,
  ],
  cardOver:
    "The time for the card step is over. We are checking with the bank what became of your payment. If your card was held in time, your membership has started and this page shows it in a moment. If not, you are not a member and nothing is charged; a hold your bank may show is let go, though it can still be shown for a few days. You can then start again from your invitation, or from \"Your account\" if you were a member before.",
  cardOpenUntil: (until: Date): Part[] => ["This step is open until ", time(until), ". After that your place is given up and nothing is charged."],
  cardButton: (totalCents: number) => `Hold ${formatMoney(totalCents)} and start my membership`,
  cardSmall: "The amount is only held now. It is taken when you make your first booking of the month, or after 72 hours, whichever comes first. Your card is kept for the monthly payment.",
  /** The website's sentence where its card form cannot be drawn. */
  cardNotReached: "We could not reach the payment service just now, so the card form cannot be shown. Nothing was charged. Please reload this page in a moment.",
  cardNotReady: "One moment: your payment is not ready for your card yet, or it is already being looked at.",
  cardContinue: "Continue to the card step",

  // ---- Resuming.
  resumeTitle: (hostName: string) => `Resume your membership with ${hostName}`,
  resumePaused: "Your membership is paused. It costs nothing and gives no member time.",
  resumeNotOffered: (hostName: string) => `${hostName} is not offering a membership at the moment, so yours cannot be resumed now. It stays paused, and you can still book ${hostName} like any customer.`,
  /** The email is promised only to a membership that was paused for this reason: only those are written to. */
  resumeNotTakingCalls: (hostName: string, reason: string | null) =>
    `${hostName} is not taking calls at the moment, so your membership cannot be resumed now. It stays paused and costs nothing.${reason === HOST_CALLS_PAUSE ? ` We write to you when ${hostName} takes calls again.` : ""}`,
  resumeKept: (hostName: string, reason: string | null = ACCOUNT_PAUSE) =>
    `Your membership was paused because ${reason === HOST_CALLS_PAUSE ? `${hostName} was not taking calls` : "one of the two accounts was paused"}, so you come back as you were: with the time you had, at the price you had (or at ${hostName}'s member price of today, if that is lower). A new month starts today.`,
  resumeAnew: (hostName: string) => `Resuming is like joining again: you get ${hostName}'s membership as it is now, and a new month starts today.`,
  // After a pause the member did not cause (plans/134): her time of today, the member's own price.
  resumeOwnPrice: (hostName: string) => `You come back with ${hostName}'s membership time of today, at the price you had (or at ${hostName}'s member price of today, if that is lower). A new month starts today.`,
  resumeSmall: (hostName: string) => `The next page asks for your card. Nothing is held before that. Resuming needs room in ${hostName}'s hours; if there is none right now, you are told and nothing changes.`,

  // ---- Paying a month that did not go through.
  payTitle: "Pay for your membership",
  payOver:
    "The time to pay for this month is over. We are checking with the bank what became of your payment. If your card was held in time, your membership goes on and this page shows it in a moment. If not, your membership is paused and nothing is charged; you can resume it from its page.",
  nothingToPay: (status: string) =>
    `There is nothing to pay here at the moment. ${status === "paused" ? "Your membership is paused; nothing is charged while it is paused, and you can resume it from its page." : status === "ended" ? "This membership has ended." : "Your membership's page shows how it stands."}`,
  payWhat: (totalCents: number, minutes: number, hostName: string, needsAction: boolean): Part[] => [
    bold(`${formatMoney(totalCents)} for ${timeWords(minutes)}`),
    ` of calls with ${hostName}: your next month. ${needsAction ? "Your bank wants you to approve this payment yourself." : "The payment did not go through."} Until it does you have no member time.`,
  ],
  payUntil: (giveUpAt: Date): Part[] => ["You can pay until ", time(giveUpAt), ". After that your membership is paused, and nothing is charged."],
  payButton: (totalCents: number) => `Hold ${formatMoney(totalCents)} for this month`,
  paySmall: "The amount is only held at first. It is taken when you make your first booking of the month, or after 72 hours, whichever comes first. The card you use here is kept for the monthly payment from now on.",
  payNowButton: "Pay now",
  payNowSmall: "The next step asks for your card.",
  paid: "Your payment went through. Your membership time is there to book.",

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
  /** The amount the button showed is not what would be agreed to any more. */
  moreAmountChanged: "The amount has changed. Look at the offer again. Nothing was changed.",
  keepAmountChanged: "The monthly amount has changed since this page was opened. Look at it again. Nothing was changed.",
  /** A "Keep my membership" that sent no amount (an app from before plans/133), for a next month that costs more than this one. */
  keepAmountUnseen: "The monthly amount of this membership has changed. Please update the app to keep it.",
  fourteenDone: "Your membership is cancelled and has ended. You will not be charged for it again. What goes back to your card is on its way, and an email tells you each amount; an amount that was only held is let go.",
  nothingToPayNow: "There is nothing to pay at the moment. This page shows how your payment stands.",
  /** The page was drawn for another month than the one that is current now: nothing is done. */
  movedOnPay: "Your membership has moved on since this page was opened. Nothing was started. Please look at it again.",
  movedOnCancel: "Your membership has moved on to another month since this page was opened. Nothing was changed. Please look at it again.",
  wrongNothingCharged: "Something went wrong. Nothing was charged. Please try again.",
  wrongNothingChanged: "Something went wrong. Nothing was changed. Please try again.",

  // ---- Only the phone app says these.
  /**
   * The app asks once more before a step that cannot be taken back (as part 10b's money steps do): the question's
   * heading and its two answers. What the step does is said in the website's own sentence beside that button.
   */
  sureCancelNowTitle: "Cancel now?",
  sureCancelTitle: "Cancel your membership?",
  sureFourteenTitle: "Cancel within 14 days?",
  sureAcceptTitle: "Accept the smaller time?",
  sureAcceptMoreTitle: "Accept more time?",
  sureDeclineTitle: "Say \"No thanks\"?",
  sureNo: "Not yet",
  /** What becomes of a step cannot be told just now: never said as done, never as refused. */
  notKnown: "We could not confirm what happened. Look again to see how your membership stands before you try again.",
  lookAgain: "Look again",
  /** Stripe's card sheet was closed, and the month is still not held. */
  sheetGivenUp: "You closed the card form before the payment was made. Nothing was held or charged.",
  sheetFailed: "Your card could not be held. Please try another card.",
  sheetNotConfirmed: "The payment could not be confirmed yet. Please look again in a moment.",
  sheetCheckAgain: "Check again",
  /** The app's list of a person's memberships. */
  listTitle: "Your memberships",
  listEmpty: "You have no membership.",
} as const;

/** One line of the app's list: where a membership stands, in a few words. */
export function standingWords(membership: Pick<Membership, "status" | "memberStoppedAt">): string {
  if (membership.status === "invited") return "Invited";
  if (membership.status === "joining") return "At the card step";
  if (membership.status === "unpaid") return "The monthly payment did not go through";
  if (membership.status === "paused") return "Paused";
  if (membership.status === "ended") return "Ended";
  return membership.memberStoppedAt ? "Cancelled: it does not renew" : "Running";
}

const MEMBER_CANCEL_RULE: Record<number, string> = {
  0: "You can cancel for free any time before the call starts. The time then goes back to your membership.",
  60: "You can cancel for free until 1 hour before the call starts, and the time goes back to your membership. After that, cancelling uses all the time you booked.",
  720: "You can cancel for free until 12 hours before the call starts, and the time goes back to your membership. After that, cancelling uses all the time you booked.",
  1440: "You can cancel for free until 24 hours before the call starts, and the time goes back to your membership. After that, cancelling uses all the time you booked.",
};

/**
 * What a member reads before booking a call from their membership's time (the website's summary
 * page, src/app/h/[handle]/book/page.tsx, and the phone app's). The points say what the booking's
 * own words version stands for (booking/rules.ts, CARD_CONSENT_VERSION): the booking records it.
 */
export const MEMBER_BOOK_WORDS = {
  title: (hostName: string) => `Book a call with ${hostName}`,
  membersOnly: "a time for members only",
  paidLabel: "Paid from your membership",
  paid: (minutes: number, cents: number, freeCents: number) => `Uses ${minutes} minutes of your membership (${formatMoney(cents)} of the ${formatMoney(freeCents)} you have left)`,
  pointsTitle: "What happens when you press \"Book\"",
  points: (input: { hostName: string; minutes: number; /** The month's whole amount, when it is only held so far: this booking takes it. */ heldCents: number | null; freeCancelMinutes: number; monthEndsAt: Date; hostToo: boolean; /** The time for free cancelling has passed already for this start (plans/101, rule 4). */ cancelPassed?: boolean }): Part[][] => [
    [bold("The call is booked at once."), ` ${input.hostName} does not need to accept it.`],
    ...(input.heldCents !== null
      ? [[`This is your first booking of this month, so the ${formatMoney(input.heldCents)} that is held on your card is `, bold("taken now"), ", before the call is booked. After that, \"Cancel now\" is no longer possible for this month."] as Part[]]
      : []),
    [
      `After the call, your membership time is used for the time ${input.hostName} was in the call during the booked time, never more than these ${input.minutes} minutes. `,
      bold("That includes time they spend waiting if you are late or do not join."),
      " If they are late, leave early or do not show up, that time comes back to you.",
    ],
    [MEMBER_END_NOW_RULE],
    // A member's booking is a call at once, with no answer to wait for: so there is no "until she accepts" here.
    [input.cancelPassed ? `This call starts sooner than ${input.hostName}'s time for free cancelling. Cancelling it uses all the time you booked.` : (MEMBER_CANCEL_RULE[input.freeCancelMinutes] ?? "")],
    ["The call must end before your month ends, on ", time(input.monthEndsAt), "."],
    ...(input.hostToo ? [[bold("You are a host too:"), " nobody can book you during this call, and you can no longer accept requests for that time."] as Part[]] : []),
  ],
  button: "Book",
  booked: "Your call is booked.",
  wrong: "Something went wrong. Nothing was booked. Please try again.",
  /** A booking that waits for its month's payment (the first booking of a month takes the month's money first). */
  paying: "This is your first booking of the month, so the month's amount is taken from your card first. Nothing is kept for you until that is done. If this page still says so after a moment, press the button.",
  finish: "Finish booking",
  notMade: "This booking could not be made.",
  finishWrong: "Something went wrong. Please try again in a moment.",
} as const;
