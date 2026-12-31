/**
 * Everything a host's own pages about her membership are made of
 * (plans/45-phone-apps/13b-a-hosts-memberships.md), put together in one place for the two that
 * show it: the website's pages (src/app/host/membership.tsx, src/app/host/membership/page.tsx)
 * and the phone app's addresses (through src/lib/app-door/host-membership.ts). How her offer stands,
 * the room her hours have, which buttons each member's row has, and every figure of a change
 * before it is saved, is worked out here, once; the sentences are in host-words.ts.
 *
 * It only reads, and it decides nothing about money: what a change does is worked out by
 * offers.ts (previewOfferChange), the same function that saving runs again. Whose membership it
 * is, is the caller's to know: the host's id comes from the login, never from a form.
 */
import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership, MembershipMonth, MembershipOffer } from "@/db/schema";
import { mayKeepMemberHours } from "@/lib/booking/calendar";
import { paymentTermsFor } from "@/lib/payments/pay-way";
import { asPriceCurrency } from "@/lib/payments/pricing";
import { commaAsPoint } from "@/lib/refunds/rules";
import { quarterOf } from "@/lib/home/hourly-price";
import { membershipsOnFor } from "@/lib/safety/switches";
import { membersOfHost } from "./access";
import type { CannotOffer, ChangeKind, Renewal } from "./host-words";
import { hostIdStand, identityState, type HostIdStand } from "@/lib/safety/identity";
import { offerOfHost, previewOfferChange } from "./offers";
import { readLengths } from "@/lib/booking/rules";
import { hostMinutes, mostTimeForEach, promisedMinutes } from "./room";
import { ACCOUNT_PAUSE, MEMBERSHIP, minutesCovered, monthTotalCents, moreTimeOpen, moreTimeProblem, lessTimeProblem, type Why } from "./rules";
import { worthIn } from "@/lib/payments/pricing";

/** The times a membership can include: 30 minutes to 100 hours, in steps of 30 minutes. */
export const MEMBERSHIP_TIMES = Array.from({ length: MEMBERSHIP.maxMinutes / MEMBERSHIP.stepMinutes }, (_, i) => (i + 1) * MEMBERSHIP.stepMinutes);

/** One member in a host's list: where they stand, and the buttons the rulebook gives the host for them. ("End membership" is on every row.) */
export type HostMember = {
  membership: Membership;
  /**
   * The money of this member's own price, and so of what more or less time would cost them
   * (plans/182-a-hosts-own-currency.md, part 7): of their current month, else of what they agreed to last, else of
   * her offer.
   */
  currency: string;
  /** The member's name as their account has it; null where it cannot be read any more. */
  name: string | null;
  paused: boolean;
  /** Paused with one of the two accounts: never which, and never why. */
  pausedWithAccount: boolean;
  /** The current month, when it has started and is not over. */
  started: MembershipMonth | null;
  /** The time left in that month. (A month whose money is only held is still whole.) */
  minutesLeft: number;
  /** Whether that month renews, as far as it can be promised. */
  renewal: Renewal;
  /**
   * A month still to be paid (a payment that failed, or a renewal being taken right now) is no
   * month that has started: pausing cancels that payment and pauses at once. Judged by the
   * month, as the library does.
   */
  openPayment: boolean;
  /** The member's own "No thanks" to an offer of less time. It stands: the host cannot undo that pause. */
  saidNo: boolean;
  /** "Pause after this month", or "Pause now" with a payment still open; null for a member who is paused, at the card step, or already paused by her. */
  pause: "after_month" | "now" | null;
  /** "Undo", for her own pause while the paid month runs. `otherStop`: the member's own cancelling, or the stop from her switching the membership off, is there too. */
  undo: { otherStop: boolean } | null;
  /** Her offer of less time that the member has not answered, which she can take back. */
  offer: { id: string; minutes: number } | null;
  /** Her offer of MORE time that the member has not answered yet (plans/133), which she can take back. */
  moreOffer: { id: string; minutes: number; minutesNow: number } | null;
  /**
   * "Offer more time": the times she can offer this member, each with what a month would then cost them. Null for
   * a member who cannot be offered more now (a stop of any kind, no month that has started, an offer open already,
   * her membership off). An empty list: there is no room in her hours.
   */
  moreTimes: Array<{ minutes: number; monthlyCents: number }> | null;
  /** The smaller times her own "Offer less time" lists, down to her membership's time (plans/134); null where there is no such button: the member has no more than that time, or cannot be offered anything. */
  lessTimes: Array<{ minutes: number; monthlyCents: number }> | null;
};

function memberRow(input: { membership: Membership; month: MembershipMonth | null; /** The money of the member's own price. */ currency: string; name: string | null; open: boolean; now: Date; /** Her offer is switched on, with its price. */ offerPricePer15Cents: number | null; /** Her membership's own time, while it is on. */ offerMinutes: number | null; /** The most time this member's next month could have (room.ts, mostTimeForEach). */ mostMinutes: number; shortestCallMinutes: number | null }): HostMember {
  const { membership, month, open, now } = input;
  const moreOpen = moreTimeOpen(membership, month, now);
  const ownMinutes = membership.ownMinutes ?? 0;
  // What the server asks again when she presses (ending.ts, offerMoreTime); a month Connect must look at is refused there.
  const mayOfferMore = membership.status === "active" && Boolean(month && (month.status === "running" || month.status === "held") && month.endsAt && month.endsAt > now) && !membership.memberStoppedAt && !membership.hostStoppedAt && !membership.offerStoppedAt && !membership.offerId && moreOpen === null && open && input.offerPricePer15Cents !== null && ownMinutes > 0 && Boolean(membership.ownPricePer15Cents);
  const pricePer15Cents = Math.min(membership.ownPricePer15Cents ?? 0, input.offerPricePer15Cents ?? 0);
  const paused = membership.status === "paused";
  const started = month && (month.status === "running" || month.status === "held") && month.endsAt && month.endsAt > now ? month : null;
  const freeCents = started ? (started.status === "held" ? started.totalCents : started.freeCents) : 0;
  const openPayment = month?.status === "to_pay";
  const saidNo = Boolean(membership.hostStoppedAt) && membership.pausedReason === "offer";
  const stops = Boolean(membership.memberStoppedAt || membership.hostStoppedAt || membership.offerStoppedAt);
  return {
    membership,
    currency: input.currency,
    name: input.name,
    paused,
    pausedWithAccount: paused && membership.pausedReason === ACCOUNT_PAUSE,
    started,
    minutesLeft: started ? minutesCovered(freeCents, started.pricePer15Cents) : 0,
    renewal: stops ? "stopped" : !open ? "not_open" : membership.offerId ? "offer" : "renews",
    openPayment,
    saidNo,
    pause: !paused && membership.status !== "joining" && !membership.hostStoppedAt ? (openPayment ? "now" : "after_month") : null,
    undo: started && membership.hostStoppedAt && !saidNo ? { otherStop: Boolean(membership.memberStoppedAt || membership.offerStoppedAt) } : null,
    offer: membership.offerId && membership.offeredMinutes ? { id: membership.offerId, minutes: membership.offeredMinutes } : null,
    moreOffer: moreOpen !== null && membership.moreOfferId ? { id: membership.moreOfferId, minutes: moreOpen, minutesNow: ownMinutes } : null,
    moreTimes: mayOfferMore
      ? MEMBERSHIP_TIMES.filter((minutes) => minutes <= input.mostMinutes && moreTimeProblem({ offeredMinutes: minutes, minutesNow: ownMinutes, pricePer15Cents, shortestCallMinutes: input.shortestCallMinutes }) === null).map((minutes) => ({ minutes, monthlyCents: monthTotalCents(pricePer15Cents, minutes) }))
      : null,
    // The same member can be offered less, down to her membership's time (ending.ts, offerLessTime, asks it all again).
    lessTimes: (() => {
      const lowest = input.offerMinutes;
      if (!mayOfferMore || lowest === null || ownMinutes <= lowest) return null;
      const times = MEMBERSHIP_TIMES.filter((minutes) => lessTimeProblem({ offeredMinutes: minutes, minutesNow: ownMinutes, shortestCallMinutes: input.shortestCallMinutes, lowestMinutes: lowest }) === null).map((minutes) => ({ minutes, monthlyCents: monthTotalCents(membership.ownPricePer15Cents ?? 0, minutes) }));
      // The biggest first: the smallest step down is what the list starts on.
      return times.length > 0 ? times.reverse() : null;
    })(),
  };
}

/**
 * A host's membership as her page shows it. Two different states are kept apart when the
 * founder's switch does not cover this host: memberships have never been opened for her (`closed`:
 * nothing is offered, and nothing else is read), or selling was stopped while she has a
 * membership or members (`open` is false: she still sees and looks after them; only what starts
 * something new is gone).
 */
export type HostMembershipPage =
  | { closed: true }
  | {
      closed: false;
      /** Memberships are on for this host (the founder's switch). */
      open: boolean;
      /**
       * The money of her price (plans/182-a-hosts-own-currency.md, part 7): what a membership she saves now is
       * offered in. (Her offer as it stands says its own, `offer.currency`; the two differ only after the money of
       * her price changed.)
       */
      currency: string;
      offer: MembershipOffer | null;
      /** What a month of her offer costs a member, and what the same time costs at her regular price (null where she has no offer, or no regular price, or her offer is in another money than her price: two moneys are never compared). */
      monthlyCents: number | null;
      regularMonthCents: number | null;
      /** What her weekly hours offer in a month and what is promised of it, in minutes, and how many more members fit (only while her offer is on). Null where the page has no room line. */
      room: { hoursMinutes: number; promisedMinutes: number; placesLeft: number | null } | null;
      /** Why she cannot offer a membership, said where the form would be. Null also while her offer is on: that one she can always change or switch off. */
      cannotOffer: CannotOffer | null;
      /**
       * She has not passed the identity check, and her membership is not on (plans/82-id-check-before-the-first-call.md):
       * the form is drawn greyed, with the way to the check. Null once she has passed, and while her offer is on.
       */
      idNeeded: Exclude<HostIdStand, "passed"> | null;
      /** The form that asks what a change would do, as it stands: the tick, the price as the field shows it, and the time. Null where there is no form. */
      form: { on: boolean; price: string; minutes: number } | null;
      /**
       * Hours for members only (plans/123): how many minutes of her usual week are such hours. Null for a host who may
       * not keep such hours (the calendar's own rule, `mayKeepMemberHours`): she is shown no way to add them.
       */
      /** `before`: she has no membership yet whose hours the calendar's old rule lets her keep (plans/193: she chooses them before she offers). */
      memberHours: { weeklyMinutes: number; before: boolean } | null;
      /** Her open invitations, counted. (Seeing them and taking one back is on the Contacts page.) */
      invitations: number;
      /** Her members, invitations left out. Null for a host who has not had a membership yet: she is not shown an empty list. */
      members: HostMember[] | null;
    };

/**
 * Her regular price and whether her payout account is ready come from the caller, which has
 * read them for its own page already.
 */
export async function gatherHostMembership(input: { hostId: string; regularPricePer15Cents: number | null; payoutsReady: boolean; now: Date }): Promise<HostMembershipPage> {
  const { hostId, now } = input;
  const [open, offer, members] = await Promise.all([membershipsOnFor(hostId), offerOfHost(db, hostId), membersOfHost(hostId)]);
  if (!open && !offer && members.length === 0) return { closed: true };

  const regular = input.regularPricePer15Cents;
  const names = new Map(
    members.length > 0
      ? (await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, members.map(({ membership }) => membership.customerId)))).map((row) => [row.id, row.name])
      : [],
  );
  // The money of a member's own price where they have no current month: what they agreed to last says it.
  const agreedIds = members.flatMap(({ membership, month }) => (!month && membership.agreementId ? [membership.agreementId] : []));
  const [hours, promised, most, [lengthsRow], keepsMemberHours, memberBlocks, [priced], agreed] = await Promise.all([
    hostMinutes(db, hostId),
    promisedMinutes(db, hostId, now),
    mostTimeForEach(db, hostId, now),
    db.select({ lengths: schema.hostCalendars.lengths }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId)),
    mayKeepMemberHours(hostId),
    db.select({ startMinute: schema.weeklyHours.startMinute, endMinute: schema.weeklyHours.endMinute }).from(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, hostId), eq(schema.weeklyHours.membersOnly, true))),
    db.select({ priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)),
    agreedIds.length > 0 ? db.select({ id: schema.membershipAgreements.id, currency: schema.membershipAgreements.currency }).from(schema.membershipAgreements).where(inArray(schema.membershipAgreements.id, agreedIds)) : Promise.resolve([] as Array<{ id: string; currency: string }>),
  ]);
  // (As where an offer is worked out: offers.ts, `workOut`.)
  const currency = priced?.priceCurrency ?? offer?.currency ?? "usd";
  const agreedMoney = new Map(agreed.map((row) => [row.id, row.currency]));
  const moneyOf = (membership: Membership, month: MembershipMonth | null): string => month?.currency ?? (membership.agreementId ? agreedMoney.get(membership.agreementId) : undefined) ?? offer?.currency ?? currency;
  const callLengths = readLengths(lengthsRow?.lengths ?? "");
  const shortestCallMinutes = callLengths.length > 0 ? Math.min(...callLengths) : null;
  const roomFor = offer && offer.includedMinutes > 0 ? Math.max(0, Math.floor((hours - promised) / offer.includedMinutes)) : 0;
  const invitations = members.filter(({ membership }) => membership.status === "invited" && membership.inviteExpiresAt && membership.inviteExpiresAt > now);
  const listed = members.filter(({ membership }) => membership.status !== "invited");
  const idStand = offer?.on ? "passed" : hostIdStand(await identityState(hostId));
  const cannotOffer: CannotOffer | null = offer?.on ? null : regular === null ? "no_page" : regular === 0 ? "free_calls" : !input.payoutsReady ? "payouts" : null;

  return {
    closed: false,
    open,
    currency,
    offer,
    monthlyCents: offer ? monthTotalCents(offer.pricePer15Cents, offer.includedMinutes) : null,
    regularMonthCents: offer && regular && offer.currency === currency ? monthTotalCents(regular, offer.includedMinutes) : null,
    room: offer?.on || members.length > 0 ? { hoursMinutes: hours, promisedMinutes: promised, placesLeft: offer?.on ? roomFor : null } : null,
    cannotOffer,
    idNeeded: idStand === "passed" ? null : idStand,
    // (The field starts on her member price only while that is in the money of her price: a number from another
    // money is never carried into the form, plans/182, part 11. Then it starts as for a first membership.)
    form: !cannotOffer && (open || offer) ? { on: offer?.on ?? true, price: ((((offer && offer.currency === currency ? offer.pricePer15Cents : null) ?? regular ?? worthIn(MEMBERSHIP.minPricePer15Cents, currency)) * 4) / 100).toFixed(2), minutes: offer?.includedMinutes ?? MEMBERSHIP.startMinutes } : null,
    // (Also before she has offered it, for a host who is able to: she chooses her hours for members first. The save's rule is `mayPaintMemberHours`.)
    memberHours: keepsMemberHours || (open && !cannotOffer) ? { weeklyMinutes: memberBlocks.reduce((sum, block) => sum + block.endMinute - block.startMinute, 0), before: !keepsMemberHours } : null,
    invitations: invitations.length,
    // The member list is for a host who has, or has had, a membership: with memberships on for every host, someone who has not set one up yet is not shown an empty list.
    // (More or less time is offered only in one money, plans/182, part 11: for a member whose own price is in another
    // money than her membership of today, the row is told that she offers none, as ending.ts refuses both.)
    members:
      offer || listed.length > 0
        ? listed.map(({ membership, month }) => {
            const offered = offer?.on && moneyOf(membership, month) === offer.currency ? offer : null;
            return memberRow({ membership, month, currency: moneyOf(membership, month), name: names.get(membership.customerId) ?? null, open, now, offerPricePer15Cents: offered?.pricePer15Cents ?? null, offerMinutes: offered?.includedMinutes ?? null, mostMinutes: most.get(membership.id) ?? 0, shortestCallMinutes });
          })
        : null,
  };
}

/**
 * Her members' rows by person, for "People I have talked to" (plans/138-manage-membership-on-the-people-list.md,
 * rule 1): the very rows of "My members" on Hosting, from the same reading. Her regular price and her payout
 * account only decide the form on Hosting, which the people list does not show, so they are not asked for here.
 */
export async function hostMembersByPerson(hostId: string, now: Date): Promise<Map<string, HostMember>> {
  const page = await gatherHostMembership({ hostId, regularPricePer15Cents: null, payoutsReady: false, now });
  return new Map((page.closed ? [] : (page.members ?? [])).map((member) => [member.membership.customerId, member]));
}

/**
 * What a change to her membership would do, for the page that shows it before she confirms
 * (the rulebook's "Changing the membership" and "Switching the offer off"): either why it cannot
 * be saved, or every figure the page says, and the values and the short mark that "Save this
 * change" hands back. Nothing is kept anywhere between the two pages, and nothing is saved by
 * asking.
 */
export type OfferChangePage =
  | { kind: "cannot_save"; /** The server's reason; null when what was typed is no price and no time at all. */ problem: string | null; /** The same reason as the sentence it is and what fills its blanks, for whoever says it in the reader's language (`hostWhySaid`); null or left out with no reason from the server. */ why?: Why | null }
  | {
      kind: "ok";
      what: ChangeKind;
      /** This is her membership as it is now: there is nothing to save. */
      nothingChanges: boolean;
      /** What "Save this change" hands back as it came: the proposed values, and the mark of what was shown. If anything changed since, saving refuses. */
      save: { on: boolean; priceCents: number; minutes: number; mark: string };
      /** The money of her price, in which every amount of the change is written (plans/182, part 7). */
      currency: string;
      /** The membership as it would be. (Switching off keeps the price and the time; only the switch moves.) */
      pricePer15Cents: number;
      minutes: number;
      monthlyCents: number;
      /** The same time at her regular price; null where she has none. */
      regularMonthCents: number | null;
      /** The price or the time of a membership she already has changes: new invitations get the new ones. */
      newInvitations: boolean;
      /** Each a number of memberships. */
      invitationsTakenBack: number;
      renewalsStopping: number;
      pausedAtOnce: number;
      /** Members whose own price goes down for good, and the price they pay now when it is the same for all of them. */
      lowered: number;
      loweredFromPer15Cents: number | null;
      /** What those members together pay less a month, and about how much of that is less for her. */
      lessPerMonthCents: number;
      lessForHostCents: number;
      /** Every member who pays: one whose month runs, and one whose payment is being tried. */
      paying: number;
    };

/**
 * `typed` is what the form sent, as it came: the tick, the price in dollars as the host typed
 * it ("7.50"), and the time in minutes. The price is turned into cents here, for everyone who asks.
 */
export async function gatherOfferChange(hostId: string, typed: { on: boolean; price: unknown; minutes: unknown }): Promise<OfferChangePage> {
  const input = { on: typed.on, pricePer15Cents: quarterOf(Math.round(Number(commaAsPoint(typed.price)) * 100)), includedMinutes: Number(typed.minutes) };
  const wellFormed = Number.isInteger(input.pricePer15Cents) && Number.isInteger(input.includedMinutes);
  const [change, current, [profile], members] = await Promise.all([
    wellFormed ? previewOfferChange(hostId, input) : null,
    offerOfHost(db, hostId),
    db.select({ pricePer15Cents: schema.hostProfiles.pricePer15Cents, priceCurrency: schema.hostProfiles.priceCurrency, country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)),
    db.select({ id: schema.memberships.id, status: schema.memberships.status }).from(schema.memberships).where(eq(schema.memberships.hostId, hostId)),
  ]);
  if (!change || change.problem) return { kind: "cannot_save", problem: change?.problem ?? null, why: change?.why ?? null };

  // Switching off keeps the price and the time; only the switch moves.
  const price = input.on || !current ? input.pricePer15Cents : current.pricePer15Cents;
  const minutes = input.on || !current ? input.includedMinutes : current.includedMinutes;
  const sameFrom = new Set(change.lowered.map((member) => member.fromPricePer15Cents)).size === 1;
  return {
    kind: "ok",
    what: change.switchingOff ? "switch_off" : !current ? "first_offer" : change.switchingOn ? "switch_on" : "change",
    nothingChanges: !change.termsChanged && !change.switchingOn && !change.switchingOff && change.lowered.length === 0,
    save: { on: input.on, priceCents: input.pricePer15Cents, minutes: input.includedMinutes, mark: change.mark },
    // (As where the change is worked out: offers.ts, `workOut`.)
    currency: profile?.priceCurrency ?? current?.currency ?? "usd",
    pricePer15Cents: price,
    minutes,
    monthlyCents: monthTotalCents(price, minutes),
    regularMonthCents: profile?.pricePer15Cents ? monthTotalCents(profile.pricePer15Cents, minutes) : null,
    newInvitations: change.termsChanged && Boolean(current),
    invitationsTakenBack: change.invitationsTakenBack.length,
    renewalsStopping: change.renewalsStopping.length,
    pausedAtOnce: change.pausedAtOnce.length,
    lowered: change.lowered.length,
    loweredFromPer15Cents: sameFrom ? change.lowered[0].fromPricePer15Cents : null,
    lessPerMonthCents: change.lessPerMonthCents,
    // What reaches the host of what members pay less: the percentage part of our fee goes down with it. An estimate, said as one.
    // (The percentage of the host's own country, with a card from there: plans/78, piece 2a.)
    // (By the fee list of her country for the money of her price: plans/182, part 7.)
    lessForHostCents: Math.round(change.lessPerMonthCents * (1 - paymentTermsFor(profile?.country ?? "US", asPriceCurrency(profile?.priceCurrency ?? "usd")).feePercentBps / 10_000)),
    paying: members.filter((member) => member.status === "active" || member.status === "unpaid").length,
  };
}
