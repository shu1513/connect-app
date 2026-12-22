/**
 * A member's own membership for the phone app (plans/45-phone-apps/13-memberships.md): what the
 * website's pages show, from the very same reading (src/lib/membership/member-page.ts) and with
 * the very same sentences (member-words.ts, wording.ts).
 *
 * What the app may do in each position of the apps' switch is asked of the one rule (rules.ts,
 * mayInApp), here for what is shown and at each address for what is done. Seeing one's own
 * membership and cancelling it are there in every position (decision 2).
 *
 * The answers are built field by field. No account id travels, the app is handed no rule about
 * money or time, and no copy of an agreement: the sentences, the box and their version come from
 * here each time and go back with the press.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership } from "@/db/schema";
import { BOOK_WORDS, CONFIRM_ID_FIRST } from "@/lib/booking/book-words";
import { whenFor } from "@/lib/booking/emails";
import { CARD_CONSENT_VERSION } from "@/lib/booking/rules";
import { invitationFor, membershipsOf } from "@/lib/membership/access";
import { invitationToShow } from "@/lib/membership/after-call";
import { openTimesForInvited } from "@/lib/membership/book";
import { cardStepOver, gatherMembership, gatherMemberBook, monthToPay, pausingAfterMonth, payingIsOver, resumeView, type MembershipPage } from "@/lib/membership/member-page";
import { MEMBER_BOOK_WORDS, MEMBER_WORDS, payBackState, standingWords } from "@/lib/membership/member-words";
import { ACCOUNT_PAUSE, isFrozen, monthTotalCents } from "@/lib/membership/rules";
import { agreementBox, agreementSentences, MEMBERSHIP_WORDING_VERSION } from "@/lib/membership/wording";
import { hostHeading } from "@/lib/profiles/host-page-words";
import { sellerLine } from "@/lib/profiles/profiles";
import { shownName } from "./host-membership";
import { mayInApp, type MembershipStep } from "./rules";
import type { AppInvitationPop, AppMemberBook, AppMembership, AppMembershipAgree, AppMembershipList, AppMemberships, AppPart, AppSure } from "./types";

/** How often the app asks again while a membership is between two states and moves on by itself. */
const MOVING_REFRESH_SECONDS = 20;

/**
 * Whether a membership is this person's to see in the app as the switch stands. One in which they
 * are, or were, a member: always (decision 2). One in which they never were (an invitation, a
 * first joining at its card step, an invitation that ended unused): only where the apps may show
 * an invitation. No invitation is shown in the other two positions.
 */
export function shownInApp(membership: Pick<Membership, "since">, position: AppMemberships): boolean {
  return membership.since !== null || mayInApp(position, "invitation");
}

/** A person's own memberships as a member, the newest first: the app's way to each of them in every position of the switch. */
/**
 * The newest open invitation of this person, for the box the app shows once over whatever screen is in front
 * (plans/124-invite-after-a-call.md). Only where the apps may show an invitation at all.
 */
export async function invitationPopFor(person: { id: string }, position: AppMemberships, now: Date): Promise<AppInvitationPop | null> {
  if (!mayInApp(position, "invitation")) return null;
  const open = await invitationToShow(person.id, now);
  if (!open) return null;
  // (A name that is an email address is never shown in the app: plain words stand in for it.)
  const name = shownName(open.hostName) ?? MEMBER_WORDS.yourHost;
  return { inviteId: open.inviteId, membershipId: open.membershipId, title: MEMBER_WORDS.inviteTitle(name), words: MEMBER_WORDS.popWhat(name, open.monthlyCents, open.minutes, open.until), see: MEMBER_WORDS.seeInvitation, notNow: MEMBER_WORDS.popNotNow };
}

export async function membershipListFor(person: { id: string }, position: AppMemberships, now: Date = new Date()): Promise<AppMembershipList> {
  const mine = (await membershipsOf(person.id)).filter((membership) => shownInApp(membership, position));
  const names = new Map(
    mine.length > 0 ? (await db.select({ id: schema.hostProfiles.userId, name: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, mine.map((membership) => membership.hostId)))).map((row) => [row.id, row.name]) : [],
  );
  return {
    title: MEMBER_WORDS.listTitle,
    empty: mine.length === 0 ? MEMBER_WORDS.listEmpty : null,
    // (A name that is an email address is never shown in the app: plain words stand in for it.)
    memberships: mine.map((membership) => ({ id: membership.id, title: MEMBER_WORDS.appName(shownName(names.get(membership.hostId) ?? null) ?? MEMBER_WORDS.yourHost), standing: standingWords(membership) })),
    // The invitation the app shows once in a box over whatever screen is in front (plans/124).
    invitation: await invitationPopFor(person, position, now),
  };
}

const sure = (title: string, words: AppPart[], yes: string): AppSure => ({ title, words, yes, no: MEMBER_WORDS.sureNo });

/** The host's name as the app may be sent it: a name with an email address in it is never shown, and plain words stand in for it. */
const hostNameOf = (page: Pick<MembershipPage, "hostName">): string => shownName(page.hostName) ?? MEMBER_WORDS.yourHost;

/** What the membership is, with the sentences a person agrees to and their version: the same for joining and for resuming. */
function agreement(hostName: string, regularPer15Cents: number, pricePer15Cents: number, minutes: number): Pick<AppMembershipAgree, "terms" | "sentences" | "box" | "wording" | "requestId"> {
  const monthly = monthTotalCents(pricePer15Cents, minutes);
  return {
    terms: { headline: MEMBER_WORDS.terms(monthly, minutes), prices: MEMBER_WORDS.termsPrices(pricePer15Cents, hostName, regularPer15Cents, monthTotalCents(regularPer15Cents, minutes)) },
    sentences: agreementSentences({ hostName, monthlyCents: monthly, includedMinutes: minutes }),
    box: agreementBox(hostName),
    // Which wording the box stands beside. It goes back with the press: a tick for other words is not taken.
    wording: MEMBERSHIP_WORDING_VERSION,
    // Made here, as the website's page makes it when it is drawn: a second press of the same screen joins once.
    requestId: randomUUID(),
  };
}

/** The four sentences for after Stripe's sheet has closed. */
const SHEET = { givenUp: MEMBER_WORDS.sheetGivenUp, failed: MEMBER_WORDS.sheetFailed, notConfirmed: MEMBER_WORDS.sheetNotConfirmed, checkAgain: MEMBER_WORDS.sheetCheckAgain };

/**
 * What "Cancel within 14 days" does, whole, as the website's page says it beside its button
 * (plans/45-phone-apps/13c-cancelling-within-14-days.md): how it begins (until which day, or that a request is on
 * record), then what the button does. Null when the button is not open: whether it is, is the server's to say
 * (src/lib/membership/fourteen-days.ts, ownFourteenDays), never the app's.
 */
function fourteenWords(page: MembershipPage): AppPart[] | null {
  const { fourteen, running } = page;
  const hostName = hostNameOf(page);
  return fourteen?.lastDay && running ? [`${MEMBER_WORDS.fourteenFor(fourteen.lastDay, fourteen.asked)} `, ...MEMBER_WORDS.fourteenWhat(hostName, running.held)] : null;
}

/**
 * The question to ask before a step of a membership that cannot be taken back, or null where the
 * step needs none. Worked out from the membership as it stands, by the page for what it shows and
 * by the address for what it asks: the two never differ.
 */
export function sureFor(page: MembershipPage, step: "cancel" | "cancel-now" | "cancel-14-days" | "accept-offer" | "decline-offer" | "accept-more"): AppSure | null {
  const { membership, current, started, running } = page;
  const hostName = hostNameOf(page);
  // More time (plans/133): the question says the amount, the day and the card, as the website's does.
  if (step === "accept-more") return page.more ? sure(MEMBER_WORDS.sureAcceptMoreTitle, MEMBER_WORDS.moreSure(hostName, page.more.minutes, page.more.monthlyCents, page.more.from), MEMBER_WORDS.moreYes) : null;
  if (step === "cancel-now") return running?.cancelNowUntil ? sure(MEMBER_WORDS.sureCancelNowTitle, MEMBER_WORDS.cancelNowWhat(running.cancelNowUntil), MEMBER_WORDS.cancelNow) : null;
  if (step === "cancel-14-days") {
    // The question says everything the explanation beside the button says: it ends the membership for good.
    const words = fourteenWords(page);
    return words ? sure(MEMBER_WORDS.sureFourteenTitle, words, MEMBER_WORDS.fourteenButton) : null;
  }
  if (step === "cancel") {
    // Cancelling at the end of a month that has started can be taken back ("Keep my membership"): no question.
    // With a payment still open there is no such month: the membership is paused at once.
    if (membership.status === "unpaid" && current) return sure(MEMBER_WORDS.sureCancelTitle, [MEMBER_WORDS.cancelUnpaid], MEMBER_WORDS.cancelTitle);
    if (membership.status === "active" && !started && current?.status === "to_pay") return sure(MEMBER_WORDS.sureCancelTitle, [MEMBER_WORDS.cancelBetweenOpenPayment], MEMBER_WORDS.cancelTitle);
    return null;
  }
  if (!membership.offerId || !membership.offeredMinutes || !started) return null;
  return step === "accept-offer"
    ? sure(MEMBER_WORDS.sureAcceptTitle, [MEMBER_WORDS.offerAcceptSure(membership.offeredMinutes, monthTotalCents(page.ownPricePer15Cents, membership.offeredMinutes))], MEMBER_WORDS.offerAccept(membership.offeredMinutes))
    : sure(MEMBER_WORDS.sureDeclineTitle, [MEMBER_WORDS.offerDeclineSure(hostName)], MEMBER_WORDS.offerDecline);
}

/**
 * One membership for its member, or null for someone else's, for one that does not exist, and for
 * one the apps' switch does not show this person (`shownInApp`). `paused`: the person's own account
 * is paused; they may look and cancel, and are offered nothing that starts something.
 */
export async function membershipPageFor(person: { id: string; paused: boolean }, membershipId: string, position: AppMemberships, now: Date, notice: string | null = null): Promise<AppMembership | null> {
  const page = await gatherMembership(person.id, membershipId, now);
  if (!page || !shownInApp(page.membership, position)) return null;
  const { membership, months, host, open, current, started, running, nextCents } = page;
  const hostName = hostNameOf(page);
  const may = (step: MembershipStep) => mayInApp(position, step);
  /** A step that starts or brings back something to pay is for someone who may act, as at every address. */
  const mayStart = (step: MembershipStep) => may(step) && !person.paused;

  const lines: AppMembership["lines"] = [];
  let book: AppMembership["book"] = null;
  let renewal: AppMembership["renewal"] = null;
  let keep: AppMembership["keep"] = null;
  let cancel: AppMembership["cancel"] = null;
  let pay: AppMembership["pay"] = null;
  let check: AppMembership["check"] = null;
  let join: AppMembership["join"] = null;
  let resume: AppMembership["resume"] = null;
  let refreshSeconds: number | null = null;

  if (membership.status === "invited") {
    // The invitation as its own page reads it: for the person it was sent to, while its 24 hours last and the host can be reached.
    const invited = membership.inviteId ? await invitationFor(person.id, membership.inviteId, now) : null;
    if (invited && !invited.expired && membership.inviteExpiresAt) {
      const minutes = membership.inviteMinutes ?? invited.offer.includedMinutes;
      lines.push({ words: MEMBER_WORDS.inviteWhat(hostName, membership.inviteExpiresAt) });
      if (mayStart("join")) {
        // The host's open times for the coming weeks, as a member would find them (general hours and hours for members only).
        const times = invited.host.canBook ? await openTimesForInvited(invited.host.userId, now) : [];
        join = {
          title: MEMBER_WORDS.inviteTitle(hostName),
          lines: [],
          ...agreement(hostName, invited.host.pricePer15Cents, invited.offer.pricePer15Cents, minutes),
          invite: membership.inviteId!,
          times: { title: MEMBER_WORDS.openTimesTitle(hostName), none: times.length === 0 ? MEMBER_WORDS.noOpenTimes(hostName, invited.host.canBook, invited.host.notTakingCalls) : null, starts: times.map((time) => time.toISOString()) },
          button: MEMBER_WORDS.join,
          small: MEMBER_WORDS.joinSmall,
        };
      }
    } else {
      lines.push({ words: [MEMBER_WORDS.invitationOver] });
    }
  }

  if (membership.status === "joining") {
    lines.push({ words: [MEMBER_WORDS.joining] });
    if (current) {
      const over = cardStepOver(current, now);
      lines.push({ words: MEMBER_WORDS.cardWhat(current.totalCents, current.includedMinutes, hostName, over) });
      if (over) {
        // Nothing is claimed before the bank was asked: a hold placed in time, whose way back arrived late, still counts.
        lines.push({ words: [MEMBER_WORDS.cardOver], alert: true });
        if (may("pay")) check = { button: MEMBER_WORDS.sheetCheckAgain, month: current.id };
        refreshSeconds = MOVING_REFRESH_SECONDS;
      } else if (host && mayStart("pay")) {
        // While the host's page is closed to this person, no way to start or continue a payment is shown (as on the website).
        pay = { title: null, lines: current.cardStepExpiresAt ? [MEMBER_WORDS.cardOpenUntil(current.cardStepExpiresAt)] : [], small: MEMBER_WORDS.cardSmall, button: MEMBER_WORDS.cardButton(current.totalCents), month: current.id, ...SHEET };
      }
    }
  }

  if (running) {
    const { month, endsAt } = running;
    if (running.troubled) lines.push({ words: MEMBER_WORDS.troubled(endsAt), alert: true });
    else lines.push({ words: MEMBER_WORDS.timeLeft(running.minutesLeft, endsAt, month.pricePer15Cents) });
    if (running.frozen) lines.push({ words: [MEMBER_WORDS.frozen], alert: true });
    // A request to cancel within 14 days that is on record, and that a rule stops for now (the payment problem or
    // the bank's question said just above): the screen says so, with no button. Pressing would only be refused.
    if (page.fourteen?.asked && page.fourteen.blockedBy) lines.push({ words: [MEMBER_WORDS.fourteenBlocked(page.fourteen.asked, page.fourteen.blockedBy)] });
    if (running.held && !running.troubled) lines.push({ words: MEMBER_WORDS.held(month.totalCents, running.cancelNowUntil) });
    // Paused for missed calls (plans/99-host-misses-calls.md): said in its own words, never why.
    if (host?.notTakingCalls) lines.push({ words: MEMBER_WORDS.hostNotTakingCalls(hostName, endsAt) });
    else if (!(host?.canBook ?? false)) lines.push({ words: [MEMBER_WORDS.cannotBook(hostName)] });
    // The first booking of a month that is only held takes the month's money: only where the apps may take it.
    else if (running.canBook && host && mayStart(running.held ? "book_held" : "book_paid")) book = { label: MEMBER_WORDS.book, handle: host.handle };

    if (month.hostCallsPausedAt && !host?.notTakingCalls) lines.push({ words: MEMBER_WORDS.unusedGoesBack(hostName, endsAt) });

    const renews: AppPart[][] = [];
    if (!running.stopped) renews.push([host?.notTakingCalls ? MEMBER_WORDS.noNextWhileNotTaking(hostName) : !open ? MEMBER_WORDS.notRenewing : membership.offerId ? MEMBER_WORDS.renewsIfAccepted(hostName) : MEMBER_WORDS.nextPayment(nextCents, running.time, running.price)]);
    if (membership.memberStoppedAt) renews.push([MEMBER_WORDS.youCancelled.before, { bold: MEMBER_WORDS.youCancelled.stress }, { time: endsAt.toISOString() }, MEMBER_WORDS.youCancelled.after]);
    if (membership.offerStoppedAt) renews.push([MEMBER_WORDS.offerSwitchedOff(hostName)]);
    if (running.saidNo) renews.push([MEMBER_WORDS.saidNo(hostName)]);
    if (membership.hostStoppedAt && !running.saidNo) renews.push([MEMBER_WORDS.hostPaused(hostName)]);
    // "Keep my membership" switches the renewal back on: said and offered only where the apps may do that.
    if (may("keep") && running.ownStop && !running.keepOpen && !host?.notTakingCalls) renews.push([MEMBER_WORDS.keepClosed(hostName, page.offerOn)]);
    renewal = { title: MEMBER_WORDS.nextTitle(running.stopped), lines: renews };
    if (running.keepOpen && mayStart("keep")) {
      // (Beside a pause of the host's the amount is said only where a next month would cost more than this one, as on the website.)
      const wouldCost = started && nextCents > started.totalCents ? ` ${MEMBER_WORDS.keepWouldCost(nextCents, running.time)}` : "";
      keep = { button: MEMBER_WORDS.keepButton, words: [`${MEMBER_WORDS.keepNothingCharged} `, ...(membership.hostStoppedAt ? [`${MEMBER_WORDS.keepOwnOnly}${wouldCost}`] : MEMBER_WORDS.keepNext(nextCents, running.time, endsAt, hostName))], amount: nextCents };
    }

    // Each way of cancelling that applies, in every position of the switch (decision 2): at the end of the month,
    // "Cancel now", and, for a new membership in its first 14 days, "Cancel within 14 days" (part 13c).
    const fourteen = fourteenWords(page);
    if (!membership.memberStoppedAt || running.canCancelNow || fourteen) {
      cancel = {
        title: MEMBER_WORDS.cancelTitle,
        intro: MEMBER_WORDS.cancelIntro(running.price, running.time, hostName),
        atEnd: membership.memberStoppedAt ? null : { button: MEMBER_WORDS.cancelAtEnd, words: MEMBER_WORDS.cancelAtEndWhat(endsAt, running.held), sure: sureFor(page, "cancel") },
        now: running.canCancelNow && running.cancelNowUntil ? { button: MEMBER_WORDS.cancelNow, words: MEMBER_WORDS.cancelNowWhat(running.cancelNowUntil), month: month.id, sure: sureFor(page, "cancel-now")! } : null,
        // For the month the screen shows, the first month of a new membership: its id goes back with the press.
        fourteen: fourteen ? { button: MEMBER_WORDS.fourteenButton, words: fourteen, month: month.id, sure: sureFor(page, "cancel-14-days")!, inView: Boolean(page.fourteen?.asked) } : null,
      };
    }
    // A request to cancel within 14 days that is on record and that nothing stops: the helper finishes it by itself,
    // usually within a few minutes, and the screen follows.
    if (page.fourteen?.asked && !page.fourteen.blockedBy) refreshSeconds = MOVING_REFRESH_SECONDS;
  }

  if (membership.status === "active" && !started) {
    const openPayment = current?.status === "to_pay";
    lines.push({ words: openPayment ? MEMBER_WORDS.nextBeingStarted(current!.totalCents) : pausingAfterMonth(membership, open) ? MEMBER_WORDS.monthEndedPausing : MEMBER_WORDS.monthEndedRenewing });
    // Cancelling stays possible in this in-between moment too: a member must always be able to stop a payment.
    if (openPayment || !membership.memberStoppedAt) {
      cancel = { title: MEMBER_WORDS.cancelTitle, intro: null, atEnd: { button: MEMBER_WORDS.cancelTitle, words: [openPayment ? MEMBER_WORDS.cancelBetweenOpenPayment : MEMBER_WORDS.cancelBetweenNotStarted], sure: sureFor(page, "cancel") }, now: null, fourteen: null };
    }
    refreshSeconds = MOVING_REFRESH_SECONDS;
  }

  if (membership.status === "unpaid" && current) {
    lines.push({ words: MEMBER_WORDS.unpaid(current.needsAction) });
    if (current.giveUpAt) lines.push({ words: MEMBER_WORDS.unpaidUntil(current.nextTryAt && current.nextTryAt > now ? current.nextTryAt : null, current.giveUpAt), soft: true });
    const toPay = monthToPay(membership, current, now);
    if (toPay && mayStart("pay")) {
      pay = {
        title: MEMBER_WORDS.payTitle,
        lines: [MEMBER_WORDS.payWhat(toPay.totalCents, toPay.includedMinutes, hostName, toPay.needsAction), ...(toPay.giveUpAt ? [MEMBER_WORDS.payUntil(toPay.giveUpAt)] : [])],
        small: MEMBER_WORDS.paySmall,
        button: MEMBER_WORDS.payNow(toPay.totalCents),
        month: toPay.id,
        ...SHEET,
      };
    } else if (payingIsOver(membership, current, now)) {
      // A hold placed in time, whose way back arrived late, still counts: nothing is claimed before the bank was asked.
      lines.push({ words: [MEMBER_WORDS.payOver], alert: true });
      if (may("pay")) check = { button: MEMBER_WORDS.sheetCheckAgain, month: current.id };
      refreshSeconds = MOVING_REFRESH_SECONDS;
    }
    cancel = { title: MEMBER_WORDS.cancelTitle, intro: null, atEnd: { button: MEMBER_WORDS.cancelTitle, words: [MEMBER_WORDS.cancelUnpaid], sure: sureFor(page, "cancel") }, now: null, fourteen: null };
  }

  if (membership.status === "paused") {
    lines.push({ words: MEMBER_WORDS.paused(membership.pausedReason, hostName, Boolean(host?.canBook)) });
    // What resuming is, and the way to it, only where the apps may resume: nothing says where else to.
    if (may("resume")) {
      lines.push({ words: [MEMBER_WORDS.pausedResuming(membership.pausedReason, hostName)], soft: true });
      if (!host) lines.push({ words: [MEMBER_WORDS.cannotResume] });
      else if (!person.paused) {
        const { offer, open: resumable, terms } = await resumeView(host, membership);
        if (!offer || !resumable) lines.push({ words: [!host.canBook ? MEMBER_WORDS.resumeNotTakingCalls(hostName, membership.pausedReason) : MEMBER_WORDS.resumeNotOffered(hostName)] });
        else {
          resume = {
            title: MEMBER_WORDS.resumeTitle(hostName),
            lines: [[terms.kept ? MEMBER_WORDS.resumeKept(hostName, membership.pausedReason) : terms.ownPrice ? MEMBER_WORDS.resumeOwnPrice(hostName) : MEMBER_WORDS.resumeAnew(hostName)]],
            ...agreement(hostName, host.pricePer15Cents, terms.pricePer15Cents, terms.includedMinutes),
            // What the screen showed beside the box: sent back as it is, and always checked (plans/55).
            offerVersion: offer.version,
            shown: { price: terms.pricePer15Cents, minutes: terms.includedMinutes },
            button: MEMBER_WORDS.resumeButton,
            small: MEMBER_WORDS.resumeSmall(hostName),
          };
        }
      }
    }
    // (A membership paused with an account is tidied up by the helper for a few moments: its receipts then move by themselves.)
    if (membership.pausedReason === ACCOUNT_PAUSE && !membership.cleanupDoneAt) refreshSeconds = MOVING_REFRESH_SECONDS;
  }

  if (membership.status === "ended") lines.push({ words: MEMBER_WORDS.ended(membership.endedReason, hostName) });

  // A host's offer of less time. What it is, is always there to read (it decides whether the membership renews); each
  // answer only where the switch allows it: accepting is new terms that are paid for, "No thanks" pays for nothing.
  const offered = membership.offerId && membership.offeredMinutes && started ? { id: membership.offerId, minutes: membership.offeredMinutes, endsAt: started.endsAt! } : null;
  const offer: AppMembership["offer"] = offered
    ? {
        title: MEMBER_WORDS.offerTitle(hostName),
        // (One sentence for the app: what is offered, then what a "no" means, with its day.)
        words: [...MEMBER_WORDS.offer(offered.minutes, page.ownMinutes, monthTotalCents(page.ownPricePer15Cents, offered.minutes), nextCents), " ", ...MEMBER_WORDS.offerPause(offered.endsAt)],
        small: MEMBER_WORDS.offerSmall(page.regularMinutes),
        offerId: offered.id,
        accept: mayStart("accept_offer") ? { button: MEMBER_WORDS.offerAccept(offered.minutes), sure: sureFor(page, "accept-offer")! } : null,
        decline: may("decline_offer") ? { button: MEMBER_WORDS.offerDecline, sure: sureFor(page, "decline-offer")! } : null,
      }
    : null;

  // A host's offer of more time (plans/133). Accepting is new terms that are paid for; "No thanks" changes nothing.
  const more: AppMembership["more"] = page.more
    ? {
        title: MEMBER_WORDS.moreTitle(hostName),
        words: MEMBER_WORDS.more(page.more.minutes, page.ownMinutes, page.more.monthlyCents, nextCents, page.more.from),
        offerId: page.more.offerId,
        amount: page.more.monthlyCents,
        accept: mayStart("accept_offer") ? { button: MEMBER_WORDS.moreAccept(page.more.minutes), sure: sureFor(page, "accept-more")! } : null,
        decline: may("decline_offer") ? { button: MEMBER_WORDS.moreDecline } : null,
      }
    : null;

  return {
    id: membership.id,
    title: MEMBER_WORDS.appName(hostName),
    status: membership.status as AppMembership["status"],
    lines,
    book,
    renewal,
    keep,
    cancel,
    offer,
    more,
    pay,
    check,
    join,
    resume,
    receipts: {
      title: MEMBER_WORDS.receiptsTitle,
      none: months.length === 0 ? MEMBER_WORDS.noReceipts : null,
      months: months.map((month) => ({
        head: MEMBER_WORDS.receiptHead(month),
        lines: [MEMBER_WORDS.receipt(month), ...((month.takenCents ?? 0) > 0 ? [[MEMBER_WORDS.receiptPlaces(month, page.payBacks.filter((line) => line.monthId === month.id))]] : []), ...(isFrozen(month) ? [[MEMBER_WORDS.receiptFrozen]] : [])],
        // Line by line, each with the state the books give it: nothing is added up here, and nothing is "paid" before the bank said so.
        payBacks: page.payBacks.filter((line) => line.monthId === month.id).map((line) => ({ state: payBackState(line, month), words: MEMBER_WORDS.payBack(line, payBackState(line, month)) })),
      })),
    },
    notKnown: MEMBER_WORDS.notKnown,
    lookAgain: MEMBER_WORDS.lookAgain,
    refreshSeconds,
    notice,
  };
}

/**
 * What a member reads before booking a call from their membership's time, or null when there is no
 * such host for this person. `mayTakeHeld`: whether the apps may take a month's money (the first
 * booking of a month that is only held does): where they may not, such a booking is "gone" here,
 * and refused by the address.
 */
export async function memberBookFor(person: { id: string }, host: { userId: string; handle: string; displayName: string; /** Her confirmed accounts, when her page is open to everyone; none on a hidden page a member can open. */ socials?: Array<{ label: string; name: string }> }, asked: { start: string | null; length: string | null }, mayTakeHeld: boolean, now: Date): Promise<AppMemberBook> {
  const minutes = Number(asked.length);
  const startsAt = new Date(String(asked.start));
  const gone: AppMemberBook = { kind: "gone", title: BOOK_WORDS.gone, button: BOOK_WORDS.chooseAnother };
  if (!Number.isInteger(minutes) || minutes <= 0) return gone;
  const page = await gatherMemberBook(person, host, minutes, startsAt, now);
  if (page.kind === "gone") return gone;
  const name = shownName(host.displayName) ?? MEMBER_WORDS.yourHost;
  // Only too close (plans/101-booking-on-short-notice.md, rule 9): the reason travels as the title of the answer
  // every app knows for a time that is gone.
  if (page.kind === "too_soon") return { ...gone, title: BOOK_WORDS.tooSoon(name, page.noticeMinutes) };
  if (page.kind === "confirm_id") return { kind: "confirm_id", title: CONFIRM_ID_FIRST.title, words: CONFIRM_ID_FIRST.words("host", name), small: CONFIRM_ID_FIRST.small(name), button: CONFIRM_ID_FIRST.button };
  const { view } = page;
  const held = view.month.status === "held";
  if (held && !mayTakeHeld) return gone;
  return {
    kind: "ok",
    heading: hostHeading(name, host.socials?.[0]),
    title: MEMBER_BOOK_WORDS.title(name),
    startsAt: startsAt.toISOString(),
    minutes,
    membersOnly: page.membersOnly ? MEMBER_BOOK_WORDS.membersOnly : null,
    hostTime: BOOK_WORDS.hostTime(name, whenFor({ timeZone: view.offer.timeZone }, startsAt)),
    paid: { label: MEMBER_BOOK_WORDS.paidLabel, words: MEMBER_BOOK_WORDS.paid(minutes, page.cents, view.freeCents) },
    pointsTitle: MEMBER_BOOK_WORDS.pointsTitle,
    seller: await sellerLine(host.userId, name),
    points: MEMBER_BOOK_WORDS.points({ hostName: name, minutes, heldCents: held ? view.month.totalCents : null, freeCancelMinutes: view.offer.freeCancelMinutes, monthEndsAt: view.monthEndsAt, hostToo: page.hostToo, cancelPassed: page.cancelPassed }),
    button: MEMBER_BOOK_WORDS.button,
    // The version of the words above about the call's charge. It goes back with the booking, which records it.
    wordsVersion: CARD_CONSENT_VERSION,
    // Made here, as the website's page makes it when it is shown: sent twice with it, a booking counts once.
    requestKey: randomUUID(),
    // (`month`: the app sends `seen` back whole when it books, so an installed app sends it too.)
    seen: { price: view.month.pricePer15Cents, freeCancel: view.offer.freeCancelMinutes, month: view.month.id },
  };
}
