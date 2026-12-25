/**
 * What a member reads about their own membership, picked and filled in
 * (plans/45-phone-apps/13-memberships.md, decisions 5, 6, 8 and 11): the membership's page, the invitation, the
 * card step, resuming, and paying a month that did not go through. One set for the website's pages
 * (src/app/memberships/[id]/, src/app/h/[handle]/membership/) and for the phone app, which is sent them. Plain
 * words and plain logic: nothing here reads anything.
 *
 * The sentences themselves are in ./member-sentences.ts, each written whole, as the areas "membership" and
 * "member-terms" (plans/171-the-app-in-your-language/04-everything-else.md, piece 4b2). `memberSaid` picks the
 * sentence for a case and fills its blanks, in the reader's language: a page asks `memberSaidIn(language)`
 * (./member-said.ts). A sentence that stresses some words, or names an exact moment, is handed out in parts: the
 * website writes a moment in the browser's time zone, the phone in its own.
 *
 * `MEMBER_WORDS`, below, is the same in English under its old name, for whoever still reads it: the emails, the
 * founder's pages, the check scripts, and the files of the pieces that come later.
 *
 * Not here: the sentences a person agrees to before joining (wording.ts, which has their version), and what
 * "Cancel within 14 days" answers when it refuses or cannot be finished yet (fourteen-days.ts, beside the rules:
 * the website and the phone app both get those from there). What that button is called and what it does is here
 * since plans/45-phone-apps/13c-cancelling-within-14-days.md, moved from the website's page.
 */
import type { Membership, MembershipMonth, MembershipRefund } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { MEMBER_END_NOW_RULE } from "@/lib/booking/rules";
import { APP_NAME } from "@/lib/home/app-name";
import { APP_WORDS } from "@/lib/home/app-words";
import { CALL_WORDS } from "@/lib/home/call-words";
import { plainDaySaid, sentenceLanguage } from "@/lib/home/day-names";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { say as sayWhole, type Values } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { formatMoney } from "@/lib/payments/access";
import { SUPPORT_EMAIL } from "@/lib/terms";
import type { OwnFourteenDays } from "./fourteen-days";
import { FOURTEEN_DAYS_TERMS } from "./fourteen-days-words";
import { hostInside, MEMBER_REFUSALS, MEMBER_TERMS, MEMBERSHIP_WORDS, type MemberTerms, type MembershipWords } from "./member-sentences";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { MEMBERSHIP_REASONS, membershipReasonSaid, type MembershipReasons } from "./reason-words";
import { ACCOUNT_PAUSE, HOST_CALLS_PAUSE, isFrozen, keepsOwnPrice } from "./rules";

const time = (at: Date): Part => ({ time: at.toISOString() });
const bold = (words: string): Part => ({ bold: words });

/**
 * Why a membership is paused, after "because": what emails.ts says to both people by email. The endings of the
 * area's own sentences ("Paused, because the host paused it."), in English, so that the page and the email can
 * never give two reasons for one pause.
 */
// plans/171, part 5.
const PAUSED_BECAUSE = "Paused, because ";
export const PAUSED_WHY: Record<string, string> = Object.fromEntries(Object.entries(MEMBERSHIP_WORDS.pausedWhy).map(([reason, sentence]) => [reason, sentence.slice(PAUSED_BECAUSE.length, -1)]));

/**
 * Where money that goes back to a member's card stands, line by line (decision 11):
 * - "owed": written down, and not sent to the bank yet;
 * - "on_its_way": the bank has it and has not finished;
 * - "paid": the bank says it is paid. Nothing else is ever called paid, but for a line the founder closed by hand
 *   because it could not go to the card (`byHand`): its sentence says which of the two ways (`payBack`);
 * - "waiting": it could not be sent: a try failed at the bank, or the month's payment is disputed
 *   with the member's bank, which freezes it. It is tried again by itself, and a person at Connect
 *   is shown it. Also one whose tries ended for good (`stoppedAt`): that one is paid by hand, and
 *   its sentence says so (`payBack`).
 */
export type PayBackState = "owed" | "on_its_way" | "paid" | "waiting";
export function payBackState(line: Pick<MembershipRefund, "status" | "lastFailedAt">, month: { dispute: string }): PayBackState {
  if (line.status === "done") return "paid";
  if (line.status === "at_stripe") return "on_its_way";
  return line.lastFailedAt || isFrozen(month) ? "waiting" : "owed";
}

/**
 * A reason the database keeps in English (why a membership ended, why an amount goes back to the card), as the
 * reader is shown it. The saved text never changes; what a person reads is looked up from it here, in this one
 * place, for every page of a member.
 */
export function reasonShown(saved: string, said: MembershipReasons, language: Language, hostName?: string): string {
  // The look-up (./reason-words.ts): a text it does not know (one the founder typed, an older wording) comes back as it is.
  return membershipReasonSaid(said, saved, language, hostName);
}

/** A request to cancel within 14 days that is on record: the day it counts from, and whether it came in writing (fourteen-days.ts). */
type FourteenAsked = NonNullable<OwnFourteenDays["asked"]>;

/**
 * The sentences `memberSaid` picks from, as said to one reader: the two areas of a member's own pages, the area
 * "lengths" for member time ("2 hours 30 minutes"), and six sentences that stand in other areas already.
 */
export type MemberSet = {
  words: MembershipWords;
  terms: MemberTerms;
  /** The saved reasons as this reader is shown them (the area "membership-reasons"). */
  reasons: MembershipReasons;
  /** What stops a request to cancel within 14 days for now (the area "fourteen-days-terms"). */
  fourteen: typeof FOURTEEN_DAYS_TERMS;
  lengths: typeof LENGTH_WORDS;
  /** "Not now" and "My memberships" (the area "app"), and "Not yet" ("host-profile"). */
  notNow: string;
  memberships: string;
  notYet: string;
  /** From the area "call": "Check again", "Your card could not be held. Please try another card." and "Something went wrong. Nothing was changed. Please try again." */
  checkAgain: string;
  cardNotHeld: string;
  wentWrong: string;
};

/** The same in English, as it is written in the code. */
export const ENGLISH_MEMBER: MemberSet = { words: MEMBERSHIP_WORDS, terms: MEMBER_TERMS, reasons: MEMBERSHIP_REASONS, fourteen: FOURTEEN_DAYS_TERMS, lengths: LENGTH_WORDS, notNow: APP_WORDS.notNow, memberships: APP_WORDS.memberships, notYet: HOST_PROFILE_WORDS.notYet, checkAgain: CALL_WORDS.payCheckAgain, cardNotHeld: CALL_WORDS.payNotHeld, wentWrong: CALL_WORDS.wentWrong };

/** One line of the app's list: where a membership stands, in a few words. `words`: the area "membership" as said to the reader; English without. */
export function standingWords(membership: Pick<Membership, "status" | "memberStoppedAt">, words: Pick<MembershipWords, "standing"> = MEMBERSHIP_WORDS): string {
  const { standing } = words;
  if (membership.status === "invited") return standing.invited;
  if (membership.status === "joining") return standing.joining;
  if (membership.status === "unpaid") return standing.unpaid;
  if (membership.status === "paused") return standing.paused;
  if (membership.status === "ended") return standing.ended;
  return membership.memberStoppedAt ? standing.stopped : standing.running;
}

/** Each sentence of an area as the reader gets it, with the same entry as it is written in the code. */
function withEnglish(said: unknown, english: unknown, known: Map<string, string>): Map<string, string> {
  if (typeof said === "string" && typeof english === "string") known.set(said, english);
  else if (said && english && typeof said === "object" && typeof english === "object") for (const key of Object.keys(english)) withEnglish((said as Record<string, unknown>)[key], (english as Record<string, unknown>)[key], known);
  return known;
}

/**
 * Every sentence of a member's own pages for one reader: `set` is the sentences in the reader's language,
 * `language` that language. Each entry is a finished sentence, or a function that picks the sentence for a case
 * and fills its blanks; one that names a moment or stresses words gives the sentence in parts.
 *
 * Money is written as everywhere (`formatMoney`). Member time and a day that stand INSIDE a sentence are written
 * in that sentence's language: English while the sentence still waits for its translation, so that nobody reads a
 * sentence that is half one language and half another.
 */
export function memberSaid(set: MemberSet, language: Language) {
  const { words: W, terms: T } = set;
  /** The language of what stands inside a sentence: `said` as the reader gets it, `english` the same entry as written in the code. */
  const into = (said: string, english: string): Language => sentenceLanguage(said, english, language);
  // A reason INSIDE a sentence is said as that sentence's language says it: English while the sentence still waits.
  const reasonsIn = (inside: Language): MembershipReasons => (inside === language ? set.reasons : MEMBERSHIP_REASONS);
  // The host's stand-in ("your host", for a host with no name to show) INSIDE a sentence is said as that sentence's
  // language says it: a page hands it over in the reader's language, and a sentence that still waits gets the
  // English one. A host's own name is never touched.
  const written = language === ENGLISH ? null : withEnglish(T, MEMBER_TERMS, withEnglish(W, MEMBERSHIP_WORDS, new Map()));
  const named = (sentence: string, values: Values): Values => {
    const english = written?.get(sentence);
    return english === undefined || typeof values.host !== "string" ? values : { ...values, host: hostInside(values.host, W.yourHost, into(sentence, english)) };
  };
  const say = (sentence: string, values: Values, inLanguage: string): string => sayWhole(sentence, named(sentence, values), inLanguage);
  /** Member time inside a sentence: "2 hours", "2 hours 30 minutes". */
  const length = (minutes: number, said: string, english: string): string => {
    const written = into(said, english);
    return written === ENGLISH ? lengthSaid(LENGTH_WORDS, minutes, ENGLISH) : lengthSaid(set.lengths, minutes, written);
  };
  /** A sentence with marks, cut into the parts a page draws. `moments`: for each mark that stands for a moment, the moment. */
  const parts = (sentence: string, values: Values, moments: Record<string, Date> = {}): Part[] => sentenceParts(sentence, named(sentence, values), Object.fromEntries(Object.entries(moments).map(([mark, at]) => [mark, at.toISOString()])), language);
  const money = formatMoney;

  return {
    /** The language these sentences are said in: for the sentences a person agrees to (wording.ts), which take it. */
    language,
    /** The rule that stops a request to cancel within 14 days for now, as this reader is told it (fourteen-days.ts names it; its English is `blockedBy`). */
    fourteenStops: (fourteen: Pick<OwnFourteenDays, "blockedBy" | "blockedWhy">): string | null => (fourteen.blockedWhy ? set.fourteen[fourteen.blockedWhy] : fourteen.blockedBy),
    // ---- What it is called.
    /** The website's heading. */
    title: (hostName: string) => say(W.title, { host: hostName }, language),
    /** The phone app's name for it, wherever the app names a membership (decision 5): what it is, and no benefit beside it. */
    appName: (hostName: string) => say(W.appName, { host: hostName }, language),
    /** Where the host can no longer be named as this member may see her. */
    yourHost: W.yourHost,

    // ---- An invitation, on the membership's own page.
    invitedOpen: (hostName: string, until: Date): Part[] => parts(W.invitedOpen, { host: hostName }, { when: until }),
    seeInvitation: W.seeInvitation,
    /**
     * The box that shows an invitation once, at the top of the screen, on the website and in the app
     * (plans/124-invite-after-a-call.md): its title is `inviteTitle`, its button `seeInvitation`.
     */
    popWhat: (hostName: string, monthlyCents: number, minutes: number, until: Date): Part[] => parts(T.popWhat, { amount: money(monthlyCents), time: length(minutes, T.popWhat, MEMBER_TERMS.popWhat), host: hostName }, { when: until }),
    popNotNow: set.notNow,
    invitationOver: T.invitationOver,

    // ---- At the card step.
    joining: T.joining,

    // ---- A month that has started.
    troubled: (endsAt: Date): Part[] => parts(T.troubled, {}, { when: endsAt }),
    timeLeft: (minutesLeft: number, endsAt: Date, pricePer15Cents: number): Part[] => parts(W.timeLeft, { time: length(minutesLeft, W.timeLeft, MEMBERSHIP_WORDS.timeLeft), price: money(pricePer15Cents) }, { when: endsAt }),
    frozen: T.frozen,
    held: (totalCents: number, takenBy: Date | null): Part[] => (takenBy ? parts(T.heldUntil, { amount: money(totalCents) }, { when: takenBy }) : parts(T.held, { amount: money(totalCents) })),
    cannotBook: (hostName: string) => say(W.cannotBook, { host: hostName }, language),
    /** The host is paused for missed calls (plans/99-host-misses-calls.md). Never why. */
    hostNotTakingCalls: (hostName: string, endsAt: Date): Part[] => parts(T.hostNotTakingCalls, { host: hostName }, { when: endsAt }),
    /** She takes calls again, in a month in which she was paused: what is not used still goes back. */
    unusedGoesBack: (hostName: string, endsAt: Date): Part[] => parts(T.unusedGoesBack, { host: hostName }, { when: endsAt }),
    noNextWhileNotTaking: (hostName: string) => say(T.noNextWhileNotTaking, { host: hostName }, language),
    book: W.book,

    // ---- Whether it renews.
    nextTitle: (stopped: boolean) => (stopped ? W.notRenewingTitle : W.nextTitle),
    notRenewing: T.notRenewing,
    renewsIfAccepted: (hostName: string) => say(T.renewsIfAccepted, { host: hostName }, language),
    /** `minutes`: the member's time a month. `price`: their price per 15 minutes, as money. */
    nextPayment: (nextCents: number, minutes: number, price: string) => say(T.nextPayment, { amount: money(nextCents), time: length(minutes, T.nextPayment, MEMBER_TERMS.nextPayment), price }, language),
    /** "You cancelled. Your membership **ends on <the day>** and is then paused. …": the stressed words and the day belong together. */
    youCancelled: (endsAt: Date): Part[] => parts(T.youCancelled, {}, { when: endsAt }),
    offerSwitchedOff: (hostName: string) => say(T.offerSwitchedOff, { host: hostName }, language),
    saidNo: (hostName: string) => say(T.saidNo, { host: hostName }, language),
    hostPaused: (hostName: string) => say(T.hostPaused, { host: hostName }, language),

    // ---- "Keep my membership".
    keepClosed: (hostName: string, offerOn: boolean) => (!offerOn ? say(T.keepClosedNoOffer, { host: hostName }, language) : T.keepClosedNotRenewing),
    keepButton: W.keepButton,
    keepNothingCharged: T.keepNothingCharged,
    keepOwnOnly: T.keepOwnOnly,
    /** Beside `keepOwnOnly`, where a next month would cost more than this one (the member accepted more time): the amount the button stands for is said, plans/133. */
    keepWouldCost: (nextCents: number, minutes: number) => say(T.keepWouldCost, { amount: money(nextCents), time: length(minutes, T.keepWouldCost, MEMBER_TERMS.keepWouldCost) }, language),
    keepNext: (nextCents: number, minutes: number, endsAt: Date, hostName: string): Part[] => parts(T.keepNext, { amount: money(nextCents), time: length(minutes, T.keepNext, MEMBER_TERMS.keepNext), host: hostName }, { when: endsAt }),

    // ---- Cancelling.
    cancelTitle: W.cancelTitle,
    cancelIntro: (price: string, minutes: number, hostName: string) => say(T.cancelIntro, { price, time: length(minutes, T.cancelIntro, MEMBER_TERMS.cancelIntro), host: hostName }, language),
    cancelAtEnd: W.cancelAtEnd,
    cancelNow: T.cancelNow,
    cancelAtEndWhat: (endsAt: Date, held: boolean): Part[] => parts(held ? T.cancelAtEndWhatHeld : T.cancelAtEndWhat, {}, { when: endsAt }),
    cancelNowWhat: (until: Date): Part[] => parts(T.cancelNowWhat, {}, { when: until }),

    // ---- "Cancel within 14 days": a new membership, in its first 14 days (the rules are in fourteen-days.ts).
    fourteenButton: W.fourteenButton,
    /**
     * How the explanation beside the button begins: until the end of which day it is open (days are counted in UTC),
     * or, with a request on record that is not finished, the day that request counts from.
     */
    fourteenFor: (lastDay: string, asked: FourteenAsked | null) =>
      asked
        ? say(asked.inWriting ? T.fourteenWritten : T.fourteenPressed, { day: asked.day }, language)
        : // The day as a person writes it, "Jan 5, 2027" (21 December 2026); "(UTC)" stays, because that is the calendar the day is counted in.
          say(T.fourteenFor, { day: plainDaySaid(lastDay, "shortYear", into(T.fourteenFor, MEMBER_TERMS.fourteenFor)) }, language),
    /** The rest of the explanation: what the button does. `held`: this month's amount is only held on the card so far. */
    fourteenWhat: (hostName: string, held: boolean): Part[] => parts(held ? T.fourteenWhatHeld : T.fourteenWhatTaken, { host: hostName }),
    /**
     * A request on record that a rule stops for now. No button is shown with it. `blockedBy`: the rule's own sentence
     * from fourteen-days.ts, which follows this one.
     */
    // (The rule's own sentence as this reader is told it: `fourteenStops` above.)
    fourteenBlocked: (asked: FourteenAsked, blockedBy: string) => `${say(asked.inWriting ? T.fourteenBlockedWritten : T.fourteenBlockedPressed, { day: asked.day }, language)} ${blockedBy}`,

    // ---- Between two months.
    nextBeingStarted: (totalCents: number): Part[] => parts(T.nextBeingStarted, { amount: money(totalCents) }),
    monthEndedPausing: parts(T.monthEndedPausing, {}),
    monthEndedRenewing: parts(T.monthEndedRenewing, {}),
    /** Beside "Cancel membership" while there is no month that has started: what the press does, as far as it is certain. */
    cancelBetweenOpenPayment: T.cancelBetweenOpenPayment,
    cancelBetweenNotStarted: T.cancelBetweenNotStarted,

    // ---- A monthly payment that did not go through.
    unpaid: (needsAction: boolean): Part[] => parts(needsAction ? T.unpaidApprove : T.unpaid, {}),
    payNow: (totalCents: number) => say(T.payNow, { amount: money(totalCents) }, language),
    unpaidUntil: (nextTryAt: Date | null, giveUpAt: Date): Part[] => (nextTryAt ? parts(T.unpaidUntilTry, {}, { next: nextTryAt, until: giveUpAt }) : parts(T.unpaidUntil, {}, { until: giveUpAt })),
    cancelUnpaid: T.cancelUnpaid,

    // ---- Paused.
    /** `hostTakesCalls`: for a membership paused because the host was not taking calls, whether she is taking calls again by now. */
    paused: (reason: string | null, hostName: string, hostTakesCalls = true): Part[] => {
      const host = { host: hostName };
      if (reason === HOST_CALLS_PAUSE && hostTakesCalls) return [bold(say(W.pausedCallsOver, host, language)), ` ${W.pausedCosts} ${say(W.pausedCallsAgain, host, language)}`];
      // Why, by the reason the database keeps; a reason that has no sentence is not said.
      const why = reason && Object.hasOwn(W.pausedWhy, reason) ? W.pausedWhy[reason as keyof MembershipWords["pausedWhy"]] : W.paused;
      const then = reason === ACCOUNT_PAUSE ? W.pausedUntilPauseOver : reason === HOST_CALLS_PAUSE ? say(W.pausedUntilCalls, host, language) : hostTakesCalls ? say(W.pausedCanBook, host, language) : say(W.pausedNotTaking, host, language);
      return [bold(why), ` ${W.pausedCosts} ${then}`];
    },
    pausedResuming: (reason: string | null, hostName: string) =>
      reason === ACCOUNT_PAUSE || reason === HOST_CALLS_PAUSE
        ? say(T.pausedResumingKept, { host: hostName }, language)
        : keepsOwnPrice(reason)
          ? // A pause the member did not cause keeps the member's price (plans/134).
            say(T.pausedResumingOwnPrice, { host: hostName }, language)
          : say(T.pausedResumingAnew, { host: hostName }, language),
    resumeButton: W.resumeButton,
    cannotResume: W.cannotResume,

    // ---- Ended. `reason`: why, as the database keeps it; it is shown through the look-up.
    ended: (reason: string | null, hostName: string): Part[] => (reason ? parts(T.endedWhy, { reason: reasonShown(reason, reasonsIn(into(T.endedWhy, MEMBER_TERMS.endedWhy)), into(T.endedWhy, MEMBER_TERMS.endedWhy)), host: hostName }) : parts(T.ended, { host: hostName })),

    // ---- A host's offer of less time.
    offerLinkOver: W.offerLinkOver,
    offerTitle: (hostName: string) => say(W.offerTitle, { host: hostName }, language),
    offer: (offeredMinutes: number, ownMinutes: number, offeredCents: number, nextCents: number): Part[] => [
      say(T.offer, { offered: length(offeredMinutes, T.offer, MEMBER_TERMS.offer), offeredAmount: money(offeredCents), own: length(ownMinutes, T.offer, MEMBER_TERMS.offer), ownAmount: money(nextCents) }, language),
    ],
    offerPause: (endsAt: Date): Part[] => parts(T.offerPause, {}, { when: endsAt }),
    /** `regularMinutes`: the time of the host's membership as it is now, which is what a resuming gives (rules.ts, resumeTerms); null while her membership is switched off. */
    offerSmall: (regularMinutes: number | null) => (regularMinutes ? say(T.offerSmallRegular, { time: length(regularMinutes, T.offerSmallRegular, MEMBER_TERMS.offerSmallRegular) }, language) : T.offerSmall),
    // What the phone app asks before each answer is sent.
    offerAcceptSure: (offeredMinutes: number, offeredCents: number) => say(T.offerAcceptSure, { time: length(offeredMinutes, T.offerAcceptSure, MEMBER_TERMS.offerAcceptSure), amount: money(offeredCents) }, language),
    offerDeclineSure: (hostName: string) => say(T.offerDeclineSure, { host: hostName }, language),
    offerAccept: (offeredMinutes: number) => say(T.acceptTime, { time: length(offeredMinutes, T.acceptTime, MEMBER_TERMS.acceptTime) }, language),
    offerDecline: W.noThanks,

    // ---- A host's offer of more time (plans/133).
    moreTitle: (hostName: string) => say(W.moreTitle, { host: hostName }, language),
    more: (offeredMinutes: number, ownMinutes: number, offeredCents: number, nextCents: number, from: Date): Part[] =>
      parts(T.more, { offered: length(offeredMinutes, T.more, MEMBER_TERMS.more), offeredAmount: money(offeredCents), own: length(ownMinutes, T.more, MEMBER_TERMS.more), ownAmount: money(nextCents) }, { when: from }),
    moreAccept: (offeredMinutes: number) => say(T.acceptTime, { time: length(offeredMinutes, T.acceptTime, MEMBER_TERMS.acceptTime) }, language),
    /** What "Accept" asks once more: the amount, the day and the card. */
    moreSure: (hostName: string, offeredMinutes: number, offeredCents: number, from: Date): Part[] => parts(T.moreSure, { amount: money(offeredCents), time: length(offeredMinutes, T.moreSure, MEMBER_TERMS.moreSure), host: hostName }, { when: from }),
    moreYes: W.moreYes,
    moreDecline: W.noThanks,

    // ---- The monthly receipts.
    receiptsTitle: W.receiptsTitle,
    noReceipts: T.noReceipts,
    receiptHead: (month: Pick<MembershipMonth, "number" | "startsAt" | "endsAt">): Part[] => (month.startsAt && month.endsAt ? parts(W.receiptHeadDays, { number: month.number }, { from: month.startsAt, to: month.endsAt }) : [say(W.receiptHead, { number: month.number }, language)]),
    /** What the month was, and what became of its money. */
    receipt: (month: MembershipMonth): Part[] => {
      const paid = month.takenCents ?? 0;
      const what = say(T.receiptWhat, { time: length(month.includedMinutes, T.receiptWhat, MEMBER_TERMS.receiptWhat), price: money(month.pricePer15Cents), total: money(month.totalCents) }, language);
      if (month.problem) return [`${what} ${paid > 0 ? say(T.receiptProblemTaken, { taken: money(paid) }, language) : T.receiptProblem}`];
      // Why nothing was charged, by how the month ended as the database keeps it; a way that has no sentence is not said.
      if (month.status === "given_up" || (month.status === "to_pay" && month.endedHow)) return [`${what} ${month.endedHow && Object.hasOwn(T.notCharged, month.endedHow) ? T.notCharged[month.endedHow as keyof MemberTerms["notCharged"]] : T.nothingCharged}`];
      if (month.status === "to_pay") return [`${what} ${T.receiptNotPaid}`];
      // When it is taken stands once, at the top of the page (the founder, 21 December 2026: less to read), not here again.
      if (month.status === "held") return [`${what} ${T.receiptHeld}`];
      return month.takenAt ? [`${what} `, ...parts(T.receiptPaidOn, { amount: money(paid) }, { when: month.takenAt })] : [`${what} ${say(T.receiptPaid, { amount: money(paid) }, language)}`];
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
      const places = { used: money(month.usedCents), aside: money(month.setAsideCents), free: money(month.freeCents), expired: money(month.expiredCents), paidBack: money(month.paidBackCents - notOwedCents) };
      const said = month.toPayBackCents > 0 ? say(T.receiptPlacesToPay, { ...places, toPay: money(month.toPayBackCents) }, language) : say(T.receiptPlaces, places, language);
      return notOwedCents > 0 ? `${said} ${say(T.receiptClosed, { amount: money(notOwedCents) }, language)}` : said;
    },
    receiptFrozen: T.receiptFrozen,
    /**
     * One amount that goes back to the card, with where it stands (decision 11). "Paid back" is said only for a line the
     * bank has called paid. A line that could not be sent says so (the website's page had no sentence for that before
     * plans/45-phone-apps/13-memberships.md: it read "is being paid back" like any other).
     *
     * The line's own reason, as the database keeps it, follows the sentence, shown through the look-up.
     */
    payBack: (line: Pick<MembershipRefund, "amountCents" | "reason" | "finishedAt"> & { stoppedAt?: Date | null; byHand?: string | null }, state: PayBackState, hostName?: string): Part[] => {
      const P = T.payBack;
      const amount = money(line.amountCents);
      const on = line.finishedAt ? { when: line.finishedAt } : null;
      // `hostName`: the host as the reader may see her; a pay-back because she cancelled a booking names her (plans/130).
      // (Her stand-in begins the reason's own sentence, and follows that sentence's language.)
      const cancelled = set.reasons.payBack.hostCancelled;
      const reason = ` ${reasonShown(line.reason, set.reasons, language, hostName === undefined ? undefined : hostInside(hostName, W.yourHost, into(cancelled, MEMBERSHIP_REASONS.payBack.hostCancelled)))}`;
      // Closed by the founder, because it could not go to the card (plans/127-paid-by-hand.md): paid another way, or
      // not owed after all. Neither is said to have gone to the card. (One that is not owed is said without the line's
      // reason: those sentences promise a payment, "... is paid back.")
      if (state === "paid" && line.byHand === "paid") return [...(on ? parts(P.byHandOn, { amount, app: APP_NAME }, on) : parts(P.byHand, { amount, app: APP_NAME })), reason];
      if (state === "paid" && line.byHand === "not_owed") return on ? parts(P.notOwedOn, { amount, app: APP_NAME, supportEmail: SUPPORT_EMAIL }, on) : parts(P.notOwed, { amount, app: APP_NAME, supportEmail: SUPPORT_EMAIL });
      if (state === "waiting" && line.stoppedAt) return [`${say(P.stopped, { amount, app: APP_NAME }, language)}${reason}`];
      if (state === "waiting") return [`${say(P.waiting, { amount }, language)}${reason}`];
      if (state === "paid") return [...(on ? parts(P.paidOn, { amount }, on) : parts(P.paid, { amount })), reason];
      return [`${say(P.onItsWay, { amount }, language)}${reason}`];
    },

    // ---- The invitation's own page.
    /** "Inner circle" (the founder, 14 December 2026): the person is let in. Written without "her" or "his": the app does not know which a host is. */
    inviteTitle: (hostName: string) => say(W.inviteTitle, { host: hostName }, language),
    inviteWhat: (hostName: string, until: Date | null): Part[] => (until ? parts(T.inviteWhatOpen, { host: hostName }, { when: until }) : parts(T.inviteWhat, { host: hostName })),
    inviteRanOutTitle: W.inviteRanOutTitle,
    inviteRanOut: (hostName: string) => say(T.inviteRanOut, { host: hostName }, language),
    openTimesTitle: (hostName: string) => say(W.openTimesTitle, { host: hostName }, language),
    noOpenTimes: (hostName: string, canBook: boolean, notTakingCalls = false) => (canBook ? W.noOpenTimes : notTakingCalls ? say(W.noTimesNotTakingCalls, { host: hostName }, language) : say(W.noTimesPageChecked, { host: hostName }, language)),
    join: W.join,
    joinSmall: T.joinSmall,

    // ---- What the membership is, beside the sentences a person agrees to (wording.ts).
    terms: (monthlyCents: number, minutes: number) => say(T.terms, { amount: money(monthlyCents), time: length(minutes, T.terms, MEMBER_TERMS.terms) }, language),
    termsPrices: (pricePer15Cents: number, hostName: string, regularPer15Cents: number, regularMonthCents: number) => say(T.termsPrices, { price: money(pricePer15Cents), host: hostName, regular: money(regularPer15Cents), regularMonth: money(regularMonthCents) }, language),

    // ---- The card step of a first month.
    cardTitle: (hostName: string) => say(W.cardTitle, { host: hostName }, language),
    cardWhat: (totalCents: number, minutes: number, hostName: string, over: boolean): Part[] =>
      over ? parts(T.cardWhatOver, { amount: money(totalCents), time: length(minutes, T.cardWhatOver, MEMBER_TERMS.cardWhatOver), host: hostName }) : parts(T.cardWhat, { amount: money(totalCents), time: length(minutes, T.cardWhat, MEMBER_TERMS.cardWhat), host: hostName }),
    cardOver: T.cardOver,
    cardOpenUntil: (until: Date): Part[] => parts(T.cardOpenUntil, {}, { when: until }),
    cardButton: (totalCents: number) => say(T.cardButton, { amount: money(totalCents) }, language),
    cardSmall: T.cardSmall,
    /** The website's sentence where its card form cannot be drawn. */
    cardNotReached: W.cardNotReached,
    cardNotReady: W.cardNotReady,
    cardContinue: W.cardContinue,

    // ---- Resuming.
    resumeTitle: (hostName: string) => say(W.resumeTitle, { host: hostName }, language),
    resumePaused: W.resumePaused,
    resumeNotOffered: (hostName: string) => say(W.resumeNotOffered, { host: hostName }, language),
    /** The email is promised only to a membership that was paused for this reason: only those are written to. */
    resumeNotTakingCalls: (hostName: string, reason: string | null) => say(reason === HOST_CALLS_PAUSE ? W.resumeNotTakingCallsWrite : W.resumeNotTakingCalls, { host: hostName }, language),
    resumeKept: (hostName: string, reason: string | null = ACCOUNT_PAUSE) => say(reason === HOST_CALLS_PAUSE ? T.resumeKeptCalls : T.resumeKeptAccount, { host: hostName }, language),
    resumeAnew: (hostName: string) => say(T.resumeAnew, { host: hostName }, language),
    // After a pause the member did not cause (plans/134): her time of today, the member's own price.
    resumeOwnPrice: (hostName: string) => say(T.resumeOwnPrice, { host: hostName }, language),
    resumeSmall: (hostName: string) => say(T.resumeSmall, { host: hostName }, language),

    // ---- Paying a month that did not go through.
    payTitle: W.payTitle,
    payOver: T.payOver,
    nothingToPay: (status: string) => (status === "paused" ? W.nothingToPayPaused : status === "ended" ? W.nothingToPayEnded : W.nothingToPay),
    payWhat: (totalCents: number, minutes: number, hostName: string, needsAction: boolean): Part[] =>
      needsAction ? parts(T.payWhatApprove, { amount: money(totalCents), time: length(minutes, T.payWhatApprove, MEMBER_TERMS.payWhatApprove), host: hostName }) : parts(T.payWhat, { amount: money(totalCents), time: length(minutes, T.payWhat, MEMBER_TERMS.payWhat), host: hostName }),
    payUntil: (giveUpAt: Date): Part[] => parts(T.payUntil, {}, { when: giveUpAt }),
    payButton: (totalCents: number) => say(T.payButton, { amount: money(totalCents) }, language),
    paySmall: T.paySmall,
    payNowButton: W.payNowButton,
    payNowSmall: W.payNowSmall,
    paid: W.paid,

    // ---- What a person is told after a step (the website's page shows it above everything; the app is sent it with the answer).
    nowPaused: T.nowPaused,
    cancelled: T.cancelled,
    cancelledNow: T.cancelledNow,
    keptStillPausing: T.keptStillPausing,
    kept: T.kept,
    accepted: T.accepted,
    declined: T.declined,
    moreAccepted: T.moreAccepted,
    moreDeclined: T.moreDeclined,
    fourteenDone: T.fourteenDone,
    nothingToPayNow: W.nothingToPayNow,
    wrongNothingCharged: W.wrongNothingCharged,
    wrongNothingChanged: set.wentWrong,

    // ---- Only the phone app says these.
    /**
     * The app asks once more before a step that cannot be taken back (as part 10b's money steps do): the question's
     * heading and its two answers. What the step does is said in the website's own sentence beside that button.
     */
    sureCancelNowTitle: W.sureCancelNowTitle,
    sureCancelTitle: W.sureCancelTitle,
    sureFourteenTitle: W.sureFourteenTitle,
    sureAcceptTitle: W.sureAcceptTitle,
    sureAcceptMoreTitle: W.sureAcceptMoreTitle,
    sureDeclineTitle: W.sureDeclineTitle,
    sureNo: set.notYet,
    /** What becomes of a step cannot be told just now: never said as done, never as refused. */
    notKnown: W.notKnown,
    lookAgain: W.lookAgain,
    /** Stripe's card sheet was closed, and the month is still not held. */
    sheetGivenUp: W.sheetGivenUp,
    sheetFailed: set.cardNotHeld,
    sheetNotConfirmed: W.sheetNotConfirmed,
    sheetCheckAgain: set.checkAgain,
    /** The app's list of a person's memberships. */
    listTitle: set.memberships,
    listEmpty: W.listEmpty,
    /** One line of that list: where a membership stands, in a few words. */
    standing: (membership: Pick<Membership, "status" | "memberStoppedAt">) => standingWords(membership, W),
  };
}
export type MemberSaid = ReturnType<typeof memberSaid>;

const ENGLISH_SAID = memberSaid(ENGLISH_MEMBER, ENGLISH);
/** The words on either side of the stressed ones of "You cancelled. …", as the old object handed them out. */
const CANCELLED = /^(.*)<b>(.*)<\/b> <when><\/when>(.*)$/.exec(MEMBER_TERMS.youCancelled) ?? ["", MEMBER_TERMS.youCancelled, "", ""];
/** Where the button of "Cancel within 14 days" is, at the end of a sentence about a request on record: "here." */
const HERE = "here.";

/**
 * The same sentences in English under their old name, each built on the areas' own English: for whoever still reads
 * them (the emails and the founder's pages, which stay English; the check scripts; and the files of pieces 4b1, 4c,
 * 4d and 4i, which move with their own piece). A page of a member's own reads `memberSaidIn(language)` instead.
 *
 * Four things keep their old form here, and only here:
 * - `youCancelled` in three pieces, around a day the old pages wrote themselves;
 * - `fourteenFor` with the place its button is at, for the screen before deleting an account (piece 4i);
 * - four sentences that are refusals of the money functions (ending.ts), which are piece 4b1's to move;
 * - `movedOnPay`, which is a refusal of a member's own step (the area "member-refusals").
 */
export const MEMBER_WORDS = {
  ...ENGLISH_SAID,
  /** "You cancelled. Your membership **ends on <the day>** and is then paused. …": the stressed words take the day with them. */
  youCancelled: { before: CANCELLED[1], stress: `${CANCELLED[2]} `, after: CANCELLED[3] },
  /** `place`: where the button is, for a screen that does not have it itself (the screen before deleting an account). */
  fourteenFor: (lastDay: string, asked: FourteenAsked | null, place = "here") => {
    const said = ENGLISH_SAID.fourteenFor(lastDay, asked);
    return asked && place !== "here" && said.endsWith(HERE) ? `${said.slice(0, -HERE.length)}${place}.` : said;
  },
  // The four below are what ending.ts refuses with: its own sentences (the area "membership-refusals"), each once.
  /** The amount the button showed is not what would be agreed to any more. */
  moreAmountChanged: MEMBERSHIP_REFUSALS.moreAmountChanged,
  keepAmountChanged: MEMBERSHIP_REFUSALS.keepAmountChanged,
  /** A "Keep my membership" that sent no amount (an app from before plans/133), for a next month that costs more than this one. */
  keepAmountUnseen: MEMBERSHIP_REFUSALS.keepAmountUnseen,
  movedOnCancel: MEMBERSHIP_REFUSALS.movedOnCancel,
  /** The page was drawn for another month than the one that is current now: nothing is done. */
  movedOnPay: MEMBER_REFUSALS.movedOnPay,
} as const;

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
  paidLabel: "Paid from my membership",
  paid: (minutes: number, cents: number, freeCents: number) => `Uses ${minutes} minutes of your membership (${formatMoney(cents)} of the ${formatMoney(freeCents)} you have left)`,
  pointsTitle: "What happens when I press \"Book\"",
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
