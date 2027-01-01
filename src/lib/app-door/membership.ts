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
 *
 * A member's own membership is said in the asker's language (plans/171, part 4, piece 4b): each function is
 * handed `language` (`AppRequest.language`) and `memberSaidIn` picks and fills the sentences (the areas
 * "membership" and "member-terms"). The area "membership-web" is the website's alone and is never read here.
 * The sentences a person agrees to with the tick box's line (wording.ts), what stops a request to cancel within 14
 * days (fourteen-days.ts) and a reason the database keeps (`reasonShown`) are said to the asker too. So is a
 * member's booking at the foot of this file (`memberBookFor`, piece 4c: the areas "member-book" and
 * "member-book-terms", with the request box's own words where the two say the same).
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership } from "@/db/schema";
import { bookSaid } from "@/lib/booking/book-said";
import { confirmIdWordsSaid, tooSoonSaid } from "@/lib/booking/book-words";
import { CARD_CONSENT_VERSION } from "@/lib/booking/rules";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { invitationFor, membershipsOf } from "@/lib/membership/access";
import { invitationToShow } from "@/lib/membership/after-call";
import { cardStepOver, gatherMembership, gatherMemberBook, monthToPay, pausingAfterMonth, payingIsOver, resumeView, type MembershipPage } from "@/lib/membership/member-page";
import { memberSaidIn } from "@/lib/membership/member-said";
import { memberBookSaidIn } from "@/lib/membership/book-said";
import { payBackState, type MemberSaid } from "@/lib/membership/member-words";
import { endMessageLine } from "@/lib/membership/end-message";
import { ACCOUNT_PAUSE, ENDED_BY_HOST, isFrozen, monthTotalCents } from "@/lib/membership/rules";
import { agreementBox, agreementSentences, MEMBERSHIP_WORDING_VERSION } from "@/lib/membership/wording";
import { momentInSentence } from "@/lib/moment-written";
import { hostHeading } from "@/lib/profiles/host-page-words";
import { sellerLine } from "@/lib/profiles/profiles";
import { words } from "@/words/areas";
import { HOST_WORDS } from "@/lib/home/host-words";
import { idBoxFor, idRuleSaid } from "./identity";
import { shownName } from "./host-membership";
import { mayInApp, type MembershipStep } from "./rules";
import type { AppInvitationPop, AppInvitationRow, AppMemberBook, AppMembership, AppMembershipAgree, AppMembershipList, AppMemberships, AppPart, AppSure } from "./types";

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
export async function invitationPopFor(person: { id: string }, position: AppMemberships, now: Date, language: Language = ENGLISH): Promise<AppInvitationPop | null> {
  if (!mayInApp(position, "invitation")) return null;
  const open = await invitationToShow(person.id, now);
  if (!open) return null;
  // (An invitation's amount is in the money of her offer: plans/182, part 7.)
  const said = memberSaidIn(language, open.currency);
  // (A name that is an email address is never shown in the app: plain words stand in for it.)
  const name = shownName(open.hostName) ?? said.yourHost;
  return { inviteId: open.inviteId, membershipId: open.membershipId, title: said.inviteTitle(name), message: open.message ? { words: open.message, from: name } : null, words: said.popWhat(open.monthlyCents, open.minutes, open.until, open.percentOff), accept: said.acceptInvitation, decline: said.declineInvitation };
}

/** The same invitation as a row of the app's home screen (plans/195-invite-with-a-message.md): her picture, the title, and one button that opens it on her page. */
export function invitationRowFor(open: { inviteId: string; membershipId: string; hostName: string; handle: string; currency: string; photoId: string | null }, language: Language = ENGLISH): AppInvitationRow {
  const said = memberSaidIn(language, open.currency);
  const name = shownName(open.hostName) ?? said.yourHost;
  return { inviteId: open.inviteId, membershipId: open.membershipId, handle: open.handle, name, photoId: open.photoId, title: said.inviteTitle(name), open: said.seeInvitation };
}

export async function membershipListFor(person: { id: string }, position: AppMemberships, now: Date = new Date(), language: Language = ENGLISH): Promise<AppMembershipList> {
  const said = memberSaidIn(language);
  const mine = (await membershipsOf(person.id)).filter((membership) => shownInApp(membership, position));
  const names = new Map(
    mine.length > 0 ? (await db.select({ id: schema.hostProfiles.userId, name: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, mine.map((membership) => membership.hostId)))).map((row) => [row.id, row.name]) : [],
  );
  return {
    title: said.listTitle,
    empty: mine.length === 0 ? said.listEmpty : null,
    // (A name that is an email address is never shown in the app: plain words stand in for it.)
    memberships: mine.map((membership) => ({ id: membership.id, title: said.appName(shownName(names.get(membership.hostId) ?? null) ?? said.yourHost), standing: said.standing(membership) })),
    // The invitation the app shows once in a box over whatever screen is in front (plans/124).
    invitation: await invitationPopFor(person, position, now, language),
  };
}

const sure = (said: MemberSaid, title: string, words: AppPart[], yes: string): AppSure => ({ title, words, yes, no: said.sureNo });

/** The host's name as the app may be sent it: a name with an email address in it is never shown, and plain words stand in for it, in the asker's language. */
const hostNameOf = (page: Pick<MembershipPage, "hostName" | "hostNamed">, said: MemberSaid): string => (page.hostNamed ? shownName(page.hostName) : null) ?? said.yourHost;

/**
 * What the membership is, with the sentences a person agrees to and their version: the same for joining and for
 * resuming. `currency`: the money of her offer, which is what is agreed to (plans/182, part 7).
 */
function agreement(language: Language, currency: string, hostName: string, regularPer15Cents: number, pricePer15Cents: number, minutes: number): Pick<AppMembershipAgree, "terms" | "sentences" | "box" | "wording" | "requestId"> {
  const said = memberSaidIn(language, currency);
  const monthly = monthTotalCents(pricePer15Cents, minutes);
  return {
    terms: { headline: said.terms(monthly, minutes, hostName), prices: said.termsPrices(pricePer15Cents, hostName, regularPer15Cents) },
    // The sentences a person agrees to and the box's line (wording.ts, the area "membership-terms"), said to this
    // reader. What is recorded with a joining is the wording's version, never the text.
    sentences: agreementSentences({ hostName, monthlyCents: monthly, currency }, said.language),
    box: agreementBox(hostName, said.language),
    // Which wording the box stands beside. It goes back with the press: a tick for other words is not taken.
    wording: MEMBERSHIP_WORDING_VERSION,
    // Made here, as the website's page makes it when it is drawn: a second press of the same screen joins once.
    requestId: randomUUID(),
  };
}

/** The four sentences for after Stripe's sheet has closed. */
const sheetOf = (said: MemberSaid) => ({ givenUp: said.sheetGivenUp, failed: said.sheetFailed, notConfirmed: said.sheetNotConfirmed, checkAgain: said.sheetCheckAgain });

/**
 * What "Cancel within 14 days" does, whole, as the website's page says it beside its button
 * (plans/45-phone-apps/13c-cancelling-within-14-days.md): how it begins (until which day, or that a request is on
 * record), then what the button does. Null when the button is not open: whether it is, is the server's to say
 * (src/lib/membership/fourteen-days.ts, ownFourteenDays), never the app's.
 */
function fourteenWords(page: MembershipPage, said: MemberSaid): AppPart[] | null {
  const { fourteen, running } = page;
  const hostName = hostNameOf(page, said);
  return fourteen?.lastDay && running ? [`${said.fourteenFor(fourteen.lastDay, fourteen.asked)} `, ...said.fourteenWhat(hostName, running.held)] : null;
}

/**
 * The question to ask before a step of a membership that cannot be taken back, or null where the
 * step needs none. Worked out from the membership as it stands, by the page for what it shows and
 * by the address for what it asks: the two never differ. `language`: the asker's.
 */
export function sureFor(page: MembershipPage, step: "cancel" | "cancel-now" | "cancel-14-days" | "accept-offer" | "decline-offer" | "accept-more", language: Language = ENGLISH): AppSure | null {
  const { membership, current, started, running } = page;
  const said = memberSaidIn(language, page.currency);
  const hostName = hostNameOf(page, said);
  // More time (plans/133): the question says the amount, the day and the card, as the website's does.
  if (step === "accept-more") return page.more ? sure(said, said.sureAcceptMoreTitle, said.moreSure(hostName, page.more.minutes, page.more.monthlyCents, page.more.from), said.moreYes) : null;
  if (step === "cancel-now") return running?.cancelNowUntil ? sure(said, said.sureCancelNowTitle, said.cancelNowWhat(running.cancelNowUntil), said.cancelNow) : null;
  if (step === "cancel-14-days") {
    // The question says everything the explanation beside the button says: it ends the membership for good.
    const words = fourteenWords(page, said);
    return words ? sure(said, said.sureFourteenTitle, words, said.fourteenButton) : null;
  }
  if (step === "cancel") {
    // Cancelling at the end of a month that has started can be taken back ("Keep my membership"): no question.
    // With a payment still open there is no such month: the membership is paused at once.
    if (membership.status === "unpaid" && current) return sure(said, said.sureCancelTitle, [said.cancelUnpaid], said.cancelTitle);
    if (membership.status === "active" && !started && current?.status === "to_pay") return sure(said, said.sureCancelTitle, [said.cancelBetweenOpenPayment], said.cancelTitle);
    return null;
  }
  if (!membership.offerId || !membership.offeredMinutes || !started) return null;
  return step === "accept-offer"
    ? sure(said, said.sureAcceptTitle, [said.offerAcceptSure(membership.offeredMinutes, monthTotalCents(page.ownPricePer15Cents, membership.offeredMinutes))], said.offerAccept(membership.offeredMinutes))
    : sure(said, said.sureDeclineTitle, [said.offerDeclineSure(hostName)], said.offerDecline);
}

/**
 * One membership for its member, or null for someone else's, for one that does not exist, and for
 * one the apps' switch does not show this person (`shownInApp`). `paused`: the person's own account
 * is paused; they may look and cancel, and are offered nothing that starts something. `notice`: what a step
 * answered, already said in the asker's language. `language`: the asker's.
 */
export async function membershipPageFor(person: { id: string; paused: boolean }, membershipId: string, position: AppMemberships, now: Date, notice: string | null = null, language: Language = ENGLISH): Promise<AppMembership | null> {
  const page = await gatherMembership(person.id, membershipId, now);
  if (!page || !shownInApp(page.membership, position)) return null;
  const { membership, months, host, open, current, started, running, nextCents } = page;
  // (Every amount of this membership in its own money: plans/182, part 7.)
  const said = memberSaidIn(language, page.currency);
  const hostName = hostNameOf(page, said);
  const SHEET = sheetOf(said);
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
      // What the host wrote with it stands first, in quotation marks and signed with her name (plans/195-invite-with-a-message.md).
      if (invited.message) lines.push({ words: [`\u201c${invited.message}\u201d \u2013 ${hostName}`] });
      lines.push({ words: said.inviteWhat(membership.inviteExpiresAt) });
      if (mayStart("join")) {
        join = {
          title: said.inviteTitle(hostName),
          lines: [],
          ...agreement(language, invited.offer.currency, hostName, invited.host.pricePer15Cents, invited.offer.pricePer15Cents, minutes),
          invite: membership.inviteId!,
          button: said.join,
          small: said.joinSmall,
        };
      }
    } else {
      lines.push({ words: [said.invitationOver] });
    }
  }

  if (membership.status === "joining") {
    lines.push({ words: [said.joining] });
    if (current) {
      const over = cardStepOver(current, now);
      lines.push({ words: said.cardWhat(current.totalCents, current.includedMinutes, hostName, over) });
      if (over) {
        // Nothing is claimed before the bank was asked: a hold placed in time, whose way back arrived late, still counts.
        lines.push({ words: [said.cardOver], alert: true });
        if (may("pay")) check = { button: said.sheetCheckAgain, month: current.id };
        refreshSeconds = MOVING_REFRESH_SECONDS;
      } else if (host && mayStart("pay")) {
        // While the host's page is closed to this person, no way to start or continue a payment is shown (as on the website).
        pay = { title: null, lines: current.cardStepExpiresAt ? [said.cardOpenUntil(current.cardStepExpiresAt)] : [], small: said.cardSmall, button: said.cardButton(current.totalCents), month: current.id, ...SHEET };
      }
    }
  }

  if (running) {
    const { month, endsAt } = running;
    if (running.troubled) lines.push({ words: said.troubled(endsAt), alert: true });
    else lines.push({ words: said.timeLeft(running.minutesLeft, endsAt) });
    if (running.frozen) lines.push({ words: [said.frozen], alert: true });
    // A request to cancel within 14 days that is on record, and that a rule stops for now (the payment problem or
    // the bank's question said just above): the screen says so, with no button. Pressing would only be refused.
    // (What stops it is the rule's own sentence, fourteen-days.ts, said to this reader.)
    if (page.fourteen?.asked && page.fourteen.blockedBy) lines.push({ words: [said.fourteenBlocked(page.fourteen.asked, said.fourteenStops(page.fourteen) ?? page.fourteen.blockedBy)] });
    if (running.held && !running.troubled) lines.push({ words: said.held(month.totalCents, running.cancelNowUntil) });
    // Paused for missed calls (plans/99-host-misses-calls.md): said in its own words, never why.
    if (host?.notTakingCalls) lines.push({ words: said.hostNotTakingCalls(hostName, endsAt) });
    else if (!(host?.canBook ?? false)) lines.push({ words: [said.cannotBook(hostName)] });
    // The first booking of a month that is only held takes the month's money: only where the apps may take it.
    else if (running.canBook && host && mayStart(running.held ? "book_held" : "book_paid")) book = { label: said.book, handle: host.handle };

    if (month.hostCallsPausedAt && !host?.notTakingCalls) lines.push({ words: said.unusedGoesBack(hostName, endsAt) });

    const renews: AppPart[][] = [];
    // ("$60.00 on <the moment this month ends>.": the app writes the moment its own way, plans/194, part 4.)
    if (!running.stopped) renews.push(host?.notTakingCalls ? [said.noNextWhileNotTaking(hostName)] : !open ? [said.notRenewing] : membership.offerId ? [said.renewsIfAccepted(hostName)] : said.nextPayment(nextCents, endsAt));
    if (membership.memberStoppedAt) renews.push(said.youCancelled(endsAt));
    // (To a member whose price is in another money than her membership of today, without the half about "Keep my membership", as on the website: plans/182, part 14.)
    if (membership.offerStoppedAt) renews.push([said.offerSwitchedOff(hostName, page.otherMoney)]);
    if (running.saidNo) renews.push([said.saidNo(hostName)]);
    if (membership.hostStoppedAt && !running.saidNo) renews.push([said.hostPaused(hostName)]);
    // "Keep my membership" switches the renewal back on: said and offered only where the apps may do that.
    // (Never to that member: the button is not here again for them.)
    if (may("keep") && running.ownStop && !running.keepOpen && !host?.notTakingCalls && !page.otherMoney) renews.push([said.keepClosed(hostName, page.offerOn)]);
    renewal = { title: said.nextTitle(running.stopped), lines: renews };
    if (running.keepOpen && mayStart("keep")) {
      // (Beside a pause of the host's the amount is said only where a next month would cost more than this one, as on the website.)
      const wouldCost = started && nextCents > started.totalCents ? ` ${said.keepWouldCost(nextCents, running.minutes)}` : "";
      keep = { button: said.keepButton, words: [`${said.keepNothingCharged} `, ...(membership.hostStoppedAt ? [`${said.keepOwnOnly}${wouldCost}`] : said.keepNext(nextCents, running.minutes, endsAt, hostName))], amount: nextCents };
    }

    // Each way of cancelling that applies, in every position of the switch (decision 2): at the end of the month,
    // "Cancel now", and, for a new membership in its first 14 days, "Cancel within 14 days" (part 13c).
    const fourteen = fourteenWords(page, said);
    if (!membership.memberStoppedAt || running.canCancelNow || fourteen) {
      cancel = {
        title: said.cancelTitle,
        intro: said.cancelIntro(hostName),
        atEnd: membership.memberStoppedAt ? null : { button: said.cancelAtEnd, words: said.cancelAtEndWhat(endsAt, running.held), sure: sureFor(page, "cancel", language) },
        now: running.canCancelNow && running.cancelNowUntil ? { button: said.cancelNow, words: said.cancelNowWhat(running.cancelNowUntil), month: month.id, sure: sureFor(page, "cancel-now", language)! } : null,
        // For the month the screen shows, the first month of a new membership: its id goes back with the press.
        fourteen: fourteen ? { button: said.fourteenButton, words: fourteen, month: month.id, sure: sureFor(page, "cancel-14-days", language)!, inView: Boolean(page.fourteen?.asked) } : null,
      };
    }
    // A request to cancel within 14 days that is on record and that nothing stops: the helper finishes it by itself,
    // usually within a few minutes, and the screen follows.
    if (page.fourteen?.asked && !page.fourteen.blockedBy) refreshSeconds = MOVING_REFRESH_SECONDS;
  }

  if (membership.status === "active" && !started) {
    const openPayment = current?.status === "to_pay";
    lines.push({ words: openPayment ? said.nextBeingStarted(current!.totalCents) : pausingAfterMonth(membership, open) ? said.monthEndedPausing : said.monthEndedRenewing });
    // Cancelling stays possible in this in-between moment too: a member must always be able to stop a payment.
    if (openPayment || !membership.memberStoppedAt) {
      cancel = { title: said.cancelTitle, intro: null, atEnd: { button: said.cancelTitle, words: [openPayment ? said.cancelBetweenOpenPayment : said.cancelBetweenNotStarted], sure: sureFor(page, "cancel", language) }, now: null, fourteen: null };
    }
    refreshSeconds = MOVING_REFRESH_SECONDS;
  }

  if (membership.status === "unpaid" && current) {
    lines.push({ words: said.unpaid(current.needsAction) });
    if (current.giveUpAt) lines.push({ words: said.unpaidUntil(current.nextTryAt && current.nextTryAt > now ? current.nextTryAt : null, current.giveUpAt), soft: true });
    const toPay = monthToPay(membership, current, now);
    if (toPay && mayStart("pay")) {
      pay = {
        title: said.payTitle,
        lines: [said.payWhat(toPay.totalCents, toPay.includedMinutes, hostName, toPay.needsAction), ...(toPay.giveUpAt ? [said.payUntil(toPay.giveUpAt)] : [])],
        small: said.paySmall,
        button: said.payNow(toPay.totalCents),
        month: toPay.id,
        ...SHEET,
      };
    } else if (payingIsOver(membership, current, now)) {
      // A hold placed in time, whose way back arrived late, still counts: nothing is claimed before the bank was asked.
      lines.push({ words: [said.payOver], alert: true });
      if (may("pay")) check = { button: said.sheetCheckAgain, month: current.id };
      refreshSeconds = MOVING_REFRESH_SECONDS;
    }
    cancel = { title: said.cancelTitle, intro: null, atEnd: { button: said.cancelTitle, words: [said.cancelUnpaid], sure: sureFor(page, "cancel", language) }, now: null, fourteen: null };
  }

  if (membership.status === "paused") {
    lines.push({ words: said.paused(membership.pausedReason, hostName, Boolean(host?.canBook)) });
    // What she wrote for a member she chose to give way when her hours were short (plans/191, rule 2).
    if (membership.pausedReason === "no_room" && membership.giveWayNote) lines.push({ words: [said.pausedNote(hostName, membership.giveWayNote)] });
    // What resuming is, and the way to it, only where the apps may resume: nothing says where else to.
    if (may("resume")) {
      lines.push({ words: [said.pausedResuming(membership.pausedReason, hostName, page.otherMoney)], soft: true });
      if (!host) lines.push({ words: [said.cannotResume] });
      else if (!person.paused) {
        const { offer, open: resumable, terms } = await resumeView(host, membership);
        if (!offer || !resumable) lines.push({ words: [!host.canBook ? said.resumeNotTakingCalls(hostName, membership.pausedReason) : said.resumeNotOffered(hostName)] });
        else {
          resume = {
            title: said.resumeTitle(hostName),
            lines: [[terms.kept ? said.resumeKept(hostName, membership.pausedReason) : terms.ownPrice ? said.resumeOwnPrice(hostName) : said.resumeAnew(hostName)]],
            ...agreement(language, offer.currency, hostName, host.pricePer15Cents, terms.pricePer15Cents, terms.includedMinutes),
            // What the screen showed beside the box: sent back as it is, and always checked (plans/55).
            offerVersion: offer.version,
            shown: { price: terms.pricePer15Cents, minutes: terms.includedMinutes },
            button: said.resumeButton,
            small: said.resumeSmall(hostName),
          };
        }
      }
    }
    // (A membership paused with an account is tidied up by the helper for a few moments: its receipts then move by themselves.)
    if (membership.pausedReason === ACCOUNT_PAUSE && !membership.cleanupDoneAt) refreshSeconds = MOVING_REFRESH_SECONDS;
  }

  if (membership.status === "ended") lines.push({ words: said.ended(membership.endedReason, hostName) });
  // What the host wrote when she ended it herself (plans/196), in quotation marks and signed with her name, as an email says it.
  if (membership.status === "ended" && membership.endedReason === ENDED_BY_HOST && membership.endedNote) lines.push({ words: [endMessageLine(membership.endedNote, hostName)] });

  // A host's offer of less time. What it is, is always there to read (it decides whether the membership renews); each
  // answer only where the switch allows it: accepting is new terms that are paid for, "No thanks" pays for nothing.
  const offered = membership.offerId && membership.offeredMinutes && started ? { id: membership.offerId, minutes: membership.offeredMinutes, endsAt: started.endsAt! } : null;
  const offer: AppMembership["offer"] = offered
    ? {
        title: said.offerTitle(hostName),
        // (One sentence for the app: what is offered, then what a "no" means, with its day.)
        words: [...said.offer(offered.minutes, page.ownMinutes, monthTotalCents(page.ownPricePer15Cents, offered.minutes), nextCents), " ", ...said.offerPause(offered.endsAt)],
        small: said.offerSmall(page.regularMinutes),
        offerId: offered.id,
        accept: mayStart("accept_offer") ? { button: said.offerAccept(offered.minutes), sure: sureFor(page, "accept-offer", language)! } : null,
        decline: may("decline_offer") ? { button: said.offerDecline, sure: sureFor(page, "decline-offer", language)! } : null,
      }
    : null;

  // A host's offer of more time (plans/133). Accepting is new terms that are paid for; "No thanks" changes nothing.
  const more: AppMembership["more"] = page.more
    ? {
        title: said.moreTitle(hostName),
        words: said.more(page.more.minutes, page.ownMinutes, page.more.monthlyCents, nextCents, page.more.from),
        offerId: page.more.offerId,
        amount: page.more.monthlyCents,
        accept: mayStart("accept_offer") ? { button: said.moreAccept(page.more.minutes), sure: sureFor(page, "accept-more", language)! } : null,
        decline: may("decline_offer") ? { button: said.moreDecline } : null,
      }
    : null;

  return {
    id: membership.id,
    title: said.appName(hostName),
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
      title: said.receiptsTitle,
      none: months.length === 0 ? said.noReceipts : null,
      months: months.map((month) => ({
        head: said.receiptHead(month),
        lines: [said.receipt(month), ...((month.takenCents ?? 0) > 0 ? [[said.receiptPlaces(month, page.payBacks.filter((line) => line.monthId === month.id))]] : []), ...(isFrozen(month) ? [[said.receiptFrozen]] : [])],
        // Line by line, each with the state the books give it: nothing is added up here, and nothing is "paid" before the bank said so.
        payBacks: page.payBacks.filter((line) => line.monthId === month.id).map((line) => ({ state: payBackState(line, month), words: said.payBack(line, payBackState(line, month), hostNameOf(page, said), month.currency) })),
      })),
    },
    notKnown: said.notKnown,
    lookAgain: said.lookAgain,
    refreshSeconds,
    notice,
  };
}

/**
 * What a member reads before booking a call from their membership's time, or null when there is no
 * such host for this person. `mayTakeHeld`: whether the apps may take a month's money (the first
 * booking of a month that is only held does): where they may not, such a booking is "gone" here,
 * and refused by the address.
 *
 * `language`: the asker's (plans/171, part 4, piece 4c). Every sentence of the answer is said in it.
 */
export async function memberBookFor(person: { id: string }, host: { userId: string; handle: string; displayName: string; /** Her confirmed accounts, when her page is open to everyone; none on a hidden page a member can open. */ socials?: Array<{ label: string; name: string }> }, asked: { start: string | null; length: string | null }, mayTakeHeld: boolean, now: Date, language: Language = ENGLISH): Promise<AppMemberBook> {
  const minutes = Number(asked.length);
  const startsAt = new Date(String(asked.start));
  const said = bookSaid(language);
  const { book } = said;
  const member = memberBookSaidIn(language);
  const gone: AppMemberBook = { kind: "gone", title: book.gone, button: book.chooseAnother };
  if (!Number.isInteger(minutes) || minutes <= 0) return gone;
  const page = await gatherMemberBook(person, host, minutes, startsAt, now);
  if (page.kind === "gone") return gone;
  // A host with no name to show is "your host", and a stand-in follows the sentence it stands in (`NameIn`): each
  // sentence below gets it in its own language, English while that sentence still waits for its translation, so
  // nobody reads "The call is booked at once. Deine Gastgeberin does not need to accept it."
  const name: NameIn = shownName(host.displayName) ?? ((inside) => words(inside, "membership").yourHost);
  /** Her name inside one sentence: `sentence` as the asker gets it, `english` the same entry as written in the code. */
  const inside = (sentence: string, english: string): string => nameIn(name, sentence, english, language);
  // Only too close (plans/101-booking-on-short-notice.md, rule 9): the reason travels as the title of the answer
  // every app knows for a time that is gone.
  if (page.kind === "too_soon") return { ...gone, title: tooSoonSaid(said, inside(book.tooSoon, BOOKING_WORDS.tooSoon), page.noticeMinutes) };
  // (`id`: the box an app since plans/200 draws. The rest is for a copy from before, which opens its ID screen.)
  if (page.kind === "confirm_id")
    return {
      kind: "confirm_id",
      title: book.confirmId.title,
      words: confirmIdWordsSaid(said, "host", inside(book.confirmId.wordsHost, BOOKING_WORDS.confirmId.wordsHost)),
      small: say(book.confirmId.small, { host: inside(book.confirmId.small, BOOKING_WORDS.confirmId.small) }, language),
      button: book.confirmId.button,
      // (Her rule begins with her name. Where "your host" stands in for it, the sentence still begins with a capital.)
      id: await idBoxFor(person, page.stand, ((rule) => (typeof name === "string" ? rule : `${rule.charAt(0).toUpperCase()}${rule.slice(1)}`))(idRuleSaid(inside(words(language, "host-page").verifiedOnly, HOST_WORDS.verifiedOnly), language)), language),
    };
  const { view } = page;
  const held = view.month.status === "held";
  if (held && !mayTakeHeld) return gone;
  return {
    kind: "ok",
    // (Only someone who has passed is shown this summary where she asks for a confirmed ID.)
    confirmed: view.offer.verifiedOnly ? words(language, "id-check").confirmed : null,
    // (The heading stands alone: the asker's language at once.)
    heading: hostHeading(typeof name === "string" ? name : name(language), host.socials?.[0]),
    title: member.title(name),
    startsAt: startsAt.toISOString(),
    minutes,
    membersOnly: page.membersOnly ? member.membersOnly : null,
    // (The moment in her own time zone is written in the language of its sentence, as an email writes one: plans/171, part 5.)
    hostTime: say(book.hostTime, { host: inside(book.hostTime, BOOKING_WORDS.hostTime), when: momentInSentence({ timeZone: view.offer.timeZone }, startsAt, book.hostTime, BOOKING_WORDS.hostTime, language) }, language),
    paid: { label: member.paidLabel, words: member.paid(minutes, page.cents, view.freeCents, view.month.currency) },
    pointsTitle: member.pointsTitle,
    seller: await sellerLine(host.userId, name, said),
    points: member.points({ hostName: name, minutes, heldCents: held ? view.month.totalCents : null, currency: view.month.currency, freeCancelMinutes: view.offer.freeCancelMinutes, monthEndsAt: view.monthEndsAt, hostToo: page.hostToo, cancelPassed: page.cancelPassed }),
    button: member.button,
    // The version of the words above about the call's charge. It goes back with the booking, which records it.
    wordsVersion: CARD_CONSENT_VERSION,
    // Made here, as the website's page makes it when it is shown: sent twice with it, a booking counts once.
    requestKey: randomUUID(),
    // (`month`: the app sends `seen` back whole when it books, so an installed app sends it too.)
    seen: { price: view.month.pricePer15Cents, freeCancel: view.offer.freeCancelMinutes, month: view.month.id },
  };
}
