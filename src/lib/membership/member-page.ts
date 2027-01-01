/**
 * Everything a member's own pages about a membership are made of
 * (plans/45-phone-apps/13-memberships.md), put together in one place for the two that show it:
 * the website's pages (src/app/memberships/[id]/, src/app/h/[handle]/membership/) and the phone
 * app's addresses (src/app/api/app/memberships/). Which buttons a state offers, and every figure
 * beside them, is worked out here, once; the sentences are in member-words.ts.
 *
 * It only reads. Whose membership it is, is asked of access.ts first, as everywhere: someone
 * else's membership and one that does not exist are both "nothing".
 */
import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership, MembershipMonth, MembershipOffer, MembershipRefund } from "@/db/schema";
import { isHostToo, tooSoonToAsk } from "@/lib/booking/bookings";
import { formatMoney } from "@/lib/payments/access";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { idBoxStandOf, identityState } from "@/lib/safety/identity";
import type { IdBoxStand } from "@/lib/safety/identity-rules";
import { membershipsOnFor } from "@/lib/safety/switches";
import { hostForMember, membershipFor, type HostForMember } from "./access";
import { memberBookingView, memberCallCents, memberOpenTimes, type MemberBookingView } from "./book";
import { ownFourteenDays, type OwnFourteenDays } from "./fourteen-days";
import { agreedInOtherMoney } from "./locks";
import { MEMBERSHIP_WORDS } from "./member-sentences";
import { offerOfHost } from "./offers";
import { holdTiming, isFrozen, minutesCovered, monthTotalCents, offerMoneyOf, resumeTerms, moreTimeOpen } from "./rules";

/** The one moment a held month's page and receipt name: until then "Cancel now" is offered, and the money is taken right after it. */
export const lastFreeMoment = (month: Pick<MembershipMonth, "authorisedAt" | "holdExpiresAt" | "takeAt">): Date | null =>
  month.authorisedAt && month.holdExpiresAt ? holdTiming({ authorisedAt: month.authorisedAt, holdExpiresAt: month.holdExpiresAt }).offeredUntil : month.takeAt;

/** Whether the card step of a first month is over: nothing more can be paid on it, also in the moments before the helper has closed it. */
export const cardStepOver = (month: Pick<MembershipMonth, "status" | "endedHow" | "cardStepExpiresAt">, now: Date): boolean =>
  month.status !== "to_pay" || Boolean(month.endedHow) || Boolean(month.cardStepExpiresAt && month.cardStepExpiresAt <= now);

/** The month a member can pay by hand after a monthly payment did not go through, or null: the current one, still open, inside its 7 days. */
export function monthToPay(membership: Pick<Membership, "status">, month: MembershipMonth | null, now: Date): MembershipMonth | null {
  return membership.status === "unpaid" && month && month.status === "to_pay" && !month.endedHow && !(month.giveUpAt && month.giveUpAt <= now) ? month : null;
}

/** The same month once its 7 days are over and the helper has not yet closed it: the bank is being asked what became of the payment. */
export function payingIsOver(membership: Pick<Membership, "status">, month: MembershipMonth | null, now: Date): boolean {
  return !monthToPay(membership, month, now) && membership.status === "unpaid" && Boolean(month && month.status === "to_pay" && !month.endedHow);
}

/**
 * A month that has started, with everything its part of the page says and offers: the time left,
 * whether the money is only held and until when it can be let go, whether and why the renewal is
 * stopped, and which of "Keep my membership", "Cancel at the end of the month" and "Cancel now"
 * are there.
 */
export type RunningFacts = {
  month: MembershipMonth;
  endsAt: Date;
  /** A problem with the payment that the founder must look at: its time is not there to book. */
  troubled: boolean;
  frozen: boolean;
  held: boolean;
  minutesLeft: number;
  /** The last moment "Cancel now" is offered; null for a month whose money was taken. */
  cancelNowUntil: Date | null;
  canCancelNow: boolean;
  /** The member's own "No thanks" to an offer of less time. */
  saidNo: boolean;
  stopped: boolean;
  /** A stop the member can take back: their own cancelling, or the one that came when the host switched her membership off. */
  ownStop: boolean;
  /** "Keep my membership" can be pressed: there is a stop of the member's own, and memberships are on for this host. */
  keepOpen: boolean;
  /** The member's price for the months to come, as money, and their time a month in minutes: a page writes the time in the reader's language. */
  price: string;
  minutes: number;
  /** A member's booking can be made from this month, as far as the month goes. */
  canBook: boolean;
};

export function runningFacts(input: { membership: Membership; month: MembershipMonth; hostCanBook: boolean; hostHandle: string | null; /** She is not taking calls (plans/99, plans/155). */ hostNotTakingCalls?: boolean; open: boolean; offerOn: boolean; now: Date }): RunningFacts {
  const { membership, month, now } = input;
  const troubled = Boolean(month.problem);
  const frozen = isFrozen(month);
  const held = month.status === "held";
  const freeCents = held ? month.totalCents : month.freeCents;
  // The last moment "Cancel now" is offered: 72 hours after the bank's own time for the hold, or sooner if the card's hold ends sooner.
  const cancelNowUntil = held ? lastFreeMoment(month) : null;
  const ownStop = Boolean(membership.memberStoppedAt || membership.offerStoppedAt);
  return {
    month,
    endsAt: month.endsAt!,
    troubled,
    frozen,
    held,
    minutesLeft: minutesCovered(freeCents, month.pricePer15Cents),
    cancelNowUntil,
    canCancelNow: Boolean(cancelNowUntil && cancelNowUntil > now),
    saidNo: Boolean(membership.hostStoppedAt) && membership.pausedReason === "offer",
    stopped: Boolean(membership.memberStoppedAt || membership.hostStoppedAt || membership.offerStoppedAt),
    ownStop,
    // Not while she is not taking calls: the step behind the button refuses then (`mustBeOpen`).
    keepOpen: ownStop && input.open && input.offerOn && !input.hostNotTakingCalls,
    price: formatMoney(membership.ownPricePer15Cents ?? month.pricePer15Cents, month.currency),
    minutes: membership.ownMinutes ?? month.includedMinutes,
    canBook: input.hostCanBook && Boolean(input.hostHandle) && !frozen && !troubled,
  };
}

export type MembershipPage = {
  membership: Membership;
  /** The newest first. */
  months: MembershipMonth[];
  /** The host as this member may see her (also when her page is hidden); null when she cannot be reached now. */
  host: HostForMember | null;
  hostName: string;
  /** `hostName` is her name. Where it is not, it holds "your host" in English, and a page says those words in the reader's language instead. */
  hostNamed: boolean;
  /** Her page's handle, also where `host` is null: an ended membership still names her. */
  handle: string | null;
  /**
   * The money of this membership (plans/182-a-hosts-own-currency.md, part 7): of its current month, else of what
   * was agreed last, else of the host's offer. The member's own price, their next month and every offer to them
   * are written in it. (A month's receipt is written in that month's own money.)
   */
  currency: string;
  /**
   * Memberships are on for this host (the founder's switch), and her own offer is switched on. `offerOn` is false
   * too for a member from before the money of her price changed (`otherMoney`): the membership they agreed to is
   * not the one she offers, so there is nothing of theirs to keep.
   */
  open: boolean;
  offerOn: boolean;
  /**
   * What this member agreed to is in another money than her membership is offered in today (plans/182, part 11;
   * rules.ts, `offerMoneyOf`). Their own price is then never set beside her member price: they are not renewed, and
   * they come back only by joining again, which is what the page must say (`pausedResuming`).
   */
  otherMoney: boolean;
  /** The time of her membership as it is now, while it is switched on: what a member who resumes comes back with. */
  regularMinutes: number | null;
  payBacks: MembershipRefund[];
  current: MembershipMonth | null;
  /** The current month, when it has started and is not over. */
  started: MembershipMonth | null;
  /** What the member's next month would cost, at their own price and time. */
  nextCents: number;
  ownMinutes: number;
  ownPricePer15Cents: number;
  /** The host's offer of MORE time that can still be answered (plans/133): its id, the bigger time, what a month would then cost, and the day it would start (the end of this month). */
  more: { offerId: string; minutes: number; monthlyCents: number; from: Date } | null;
  running: RunningFacts | null;
  /**
   * "Cancel within 14 days" for a month that has started (fourteen-days.ts, ownFourteenDays): whether the member's
   * own button is open and until which day, a request on record, and what stops such a request for now. Null when
   * there is nothing to show about it. Asked only where the pages show it: with a month that has started.
   */
  fourteen: OwnFourteenDays | null;
};

/** One membership as its member's page shows it; null for someone else's and for one that does not exist. */
export async function gatherMembership(viewerId: string, membershipId: string, now: Date): Promise<MembershipPage | null> {
  const found = await membershipFor(viewerId, membershipId);
  if (!found) return null;
  const { membership, months } = found;
  // The host as this member may see her (also when her page is hidden). An ended membership still names her.
  const [host, [profile], open, [hostOffer], payBacks, [agreed]] = await Promise.all([
    hostForMember(viewerId, membership.hostId, now),
    db.select({ displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle, priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, membership.hostId)),
    membershipsOnFor(membership.hostId),
    db.select({ on: schema.membershipOffers.on, includedMinutes: schema.membershipOffers.includedMinutes, currency: schema.membershipOffers.currency }).from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, membership.hostId)),
    months.length > 0 ? db.select().from(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, months.map((month) => month.id))) : Promise.resolve([] as MembershipRefund[]),
    // What was agreed last says its money, for a membership with no current month.
    membership.agreementId ? db.select({ currency: schema.membershipAgreements.currency }).from(schema.membershipAgreements).where(eq(schema.membershipAgreements.id, membership.agreementId)) : Promise.resolve([] as Array<{ currency: string }>),
  ]);
  const current = months.find((month) => month.id === membership.currentMonthId) ?? null;
  const started = current && (current.status === "running" || current.status === "held") && current.endsAt && current.endsAt > now ? current : null;
  const ownPricePer15Cents = membership.ownPricePer15Cents ?? 0;
  const ownMinutes = membership.ownMinutes ?? 0;
  // (The same question as locks.ts, `agreedInOtherMoney`, from what this page has read already.)
  const otherMoney = agreed !== undefined && agreed.currency !== offerMoneyOf(hostOffer, profile?.priceCurrency);
  const offerOn = Boolean(hostOffer?.on) && !otherMoney;
  const running = membership.status === "active" && started ? runningFacts({ membership, month: started, hostCanBook: host?.canBook ?? false, hostHandle: host?.handle ?? null, hostNotTakingCalls: host?.notTakingCalls ?? false, open, offerOn, now }) : null;
  const named = host?.displayName ?? profile?.displayName ?? null;
  const hostName = named ?? MEMBERSHIP_WORDS.yourHost;
  const moreMinutes = moreTimeOpen(membership, current, now);
  return {
    membership,
    months,
    host,
    hostName,
    hostNamed: named !== null,
    handle: host?.handle ?? profile?.handle ?? null,
    currency: current?.currency ?? agreed?.currency ?? hostOffer?.currency ?? "usd",
    open,
    offerOn,
    otherMoney,
    regularMinutes: hostOffer?.on ? hostOffer.includedMinutes : null,
    // Each line keeps its reason as the database has it: the page looks it up in the reader's language, and a
    // pay-back because she cancelled a booking names her there, as the member knows her today (plans/130).
    payBacks,
    current,
    started,
    nextCents: monthTotalCents(ownPricePer15Cents, ownMinutes),
    ownMinutes,
    ownPricePer15Cents,
    more: moreMinutes !== null && membership.moreOfferId && current?.endsAt ? { offerId: membership.moreOfferId, minutes: moreMinutes, monthlyCents: monthTotalCents(ownPricePer15Cents, moreMinutes), from: current.endsAt } : null,
    running,
    // A new membership in its first 14 days can be cancelled at once by its member (plans/46, part 3c).
    fourteen: running ? await ownFourteenDays(membership, now) : null,
  };
}

/** While there is no month that has started: whether the membership is on its way to a pause (and not to a new month). */
export const pausingAfterMonth = (membership: Membership, open: boolean): boolean => Boolean(membership.memberStoppedAt || membership.hostStoppedAt || membership.offerStoppedAt || membership.offerId || !open);

/**
 * What a paused member would come back with, and whether resuming is open at all: the host's
 * membership as it is now, or, after a pause with an account, the member's own time and the lower
 * of two prices (rules.ts, resumeTerms; plans/55), or, after a pause that came from her offer of
 * less time, her time of today at the lower of those two prices (plans/134). The page shows these, and the resuming checks
 * that they are still what the member would get.
 */
export async function resumeView(host: HostForMember, membership: Membership): Promise<{ offer: MembershipOffer | null; open: boolean; terms: { pricePer15Cents: number; includedMinutes: number; kept: boolean; ownPrice?: boolean } }> {
  const offer = await offerOfHost(db, host.userId);
  // Nobody resumes with a host who is paused for missed calls (plans/99-host-misses-calls.md, rule 10).
  // Nor with one whose page is not approved (membership/close.ts pauses a renewal for that): `canBook` is both.
  const open = Boolean(offer?.on) && host.canBook && (await membershipsOnFor(host.userId));
  // What they come back with: the same rule the resuming itself uses (plans/55).
  // (Across two moneys it is her membership as it is now, never the member's own price: plans/182, part 11.)
  const terms = offer ? resumeTerms(membership, offer, !(await agreedInOtherMoney(db, membership))) : { pricePer15Cents: 0, includedMinutes: 0, kept: false };
  return { offer, open, terms };
}

/**
 * What a member's booking summary shows for one time and length, before anything is booked:
 * - "gone": this person has no membership time with this host to book from, or the time is not
 *   open for a member (a block either way, a membership that cannot be booked from, and a time
 *   that is gone all look the same from here);
 * - "confirm_id": the host only takes calls from people who have confirmed their ID;
 * - "ok": the time, what the call sets aside from the month, and whether this booking would take
 *   the money of a month that is only held so far.
 * It only reads; the booking itself checks everything again under its locks (book.ts).
 */
export type MemberBookPage =
  | { kind: "gone" }
  /**
   * Only too close: the time starts sooner than the host's shortest notice (plans/101-booking-on-short-notice.md,
   * rule 9). Said only to a member who may book from this membership; everyone else reads "gone".
   */
  | { kind: "too_soon"; noticeMinutes: number }
  | { kind: "confirm_id"; /** What the box shows (plans/200, rule 5). */ stand: IdBoxStand }
  | { kind: "ok"; view: MemberBookingView; membersOnly: boolean; cents: number; /** The member is a host too: nobody can book them during this call. */ hostToo: boolean; /** The host's time for free cancelling has passed already for this start (rule 4). */ cancelPassed: boolean };

export async function gatherMemberBook(person: { id: string }, host: { userId: string }, minutes: number, startsAt: Date, now: Date): Promise<MemberBookPage> {
  const view = person.id !== host.userId && !(await isBlockedEitherWay(person.id, host.userId)) ? await memberBookingView(person.id, host.userId, now) : null;
  const open = view && !Number.isNaN(startsAt.getTime()) ? await memberOpenTimes(view, minutes, now) : [];
  const time = open.find((o) => o.startsAt.getTime() === startsAt.getTime());
  if (view && !time && view.lengths.includes(minutes) && !Number.isNaN(startsAt.getTime()) && tooSoonToAsk(view.offer, startsAt, now)) return { kind: "too_soon", noticeMinutes: view.offer.noticeMinutes };
  if (!view || !time) return { kind: "gone" };
  if (view.offer.verifiedOnly && !(await identityState(person.id)).passed) {
    // Stripe is asked how a check of theirs stands before the box is drawn (plans/200, rule 5): it may have passed meanwhile.
    const stand = await idBoxStandOf(person.id);
    if (stand !== "passed") return { kind: "confirm_id", stand };
  }
  return { kind: "ok", view, membersOnly: time.membersOnly, cents: memberCallCents(view.month.pricePer15Cents, minutes), hostToo: await isHostToo(person.id), cancelPassed: startsAt.getTime() - view.offer.freeCancelMinutes * 60_000 <= now.getTime() };
}
