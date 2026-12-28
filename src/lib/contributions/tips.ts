/**
 * What the pages, and the step that starts a tip, read about tips (plans/44). Reading only:
 * nothing here writes anything, and nothing asks Stripe.
 *
 * `tipFacts` reads everything the rule needs (tip-rules.ts, `whyNoTip`) through the reader it is
 * given. The box on a call's results and the start of a tip both use it, so the page can never
 * offer what the server refuses.
 */
import { and, asc, desc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call, Contribution } from "@/db/schema";
import { loadAttendance } from "@/lib/attendance/load";
import { roleOnCall } from "@/lib/calls";
import { canBePaidIn, exactTipTermsFor, hostWayTipTerms } from "@/lib/payments/pay-way";
import { placeOf } from "@/lib/payments/place";
import { asPriceCurrency, type FeeTerms, type PriceCurrency } from "@/lib/payments/pricing";
import { stripeConfigured } from "@/lib/payments/stripe";
import { askAfterCall } from "@/lib/projects/ask";
import { myRating, ratingStateOf } from "@/lib/ratings/ratings";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { switches, tipsOn } from "@/lib/safety/switches";
import { TIP_FEE_TERMS, tipReachesHost, whyNoTip, type TipFacts } from "./tip-rules";
import { paymentRows, type PaymentRow } from "./views";

type Reader = Pick<typeof db, "select">;

const pays = schema.contributionPayments;
const tips = schema.contributions;

/**
 * Is there a tip for this call that is not certainly gone (decision 5)? Every earlier PAYMENT of a
 * tip for the call is looked at, not the tip's own state: a tip that was marked cancelled is only
 * gone once its payment is "given up" (Stripe has confirmed that the hold is gone, or there never
 * was one), and one whose money was taken after all counts for good, also after a refund.
 */
export async function tipThere(reader: Reader, callId: string): Promise<boolean> {
  const [found] = await reader
    .select({ id: tips.id })
    .from(tips)
    .leftJoin(pays, eq(pays.contributionId, tips.id))
    .where(and(eq(tips.kind, "tip"), eq(tips.callId, callId), or(isNull(pays.id), ne(pays.status, "given_up"))))
    .limit(1);
  return Boolean(found);
}

/**
 * The terms a tip for this host is written with, and whether its card payment is made in the host's own name
 * (plans/78, part 4): for a host in one of the six countries the card cost of that country, the country, and the
 * account linked to her at this moment (payments/place.ts). For every other host the tip's usual terms. Null when
 * no tip in this money can be given to her where she is now.
 */
export async function tipTermsOfHost(reader: Reader, hostId: string, currency: PriceCurrency = "usd"): Promise<TipTerms | null> {
  const place = await placeOf(reader, hostId);
  // Null for a money that cannot be charged in her name where she is at this moment (Tom's call was in Australian
  // dollars and he has moved to London since: plans/182, part 11 settles that). Judged by the very look the fee is
  // read with, so a move in between cannot make the fee's own list refuse the pair.
  if (!canBePaidIn(place.country, currency)) return null;
  // By the card that pays (plans/182, decision 12): a tip in the host's own money always; a tip in US dollars once
  // the founder has opened it (with the agreements that say so). Then the fee is Stripe's price for the very card.
  if (currency !== "usd" || (await switches(reader)).tipCardFee) {
    const exact = exactTipTermsFor(place.country ?? "US", currency);
    return {
      terms: { percentBps: exact.feePercentBps, fixedCents: exact.feeFixedCents, foreignCardBps: exact.feeForeignCardBps },
      nearCardBps: exact.feeNearCardBps,
      sellerCountry: exact.sellerCountry,
      sellerAccountId: exact.sellerCountry ? place.accountId : null,
      currency,
    };
  }
  const own = place.country ? hostWayTipTerms(place.country) : null;
  return own ? { terms: own, nearCardBps: null, sellerCountry: place.country, sellerAccountId: place.accountId, currency } : { terms: TIP_FEE_TERMS, nearCardBps: null, sellerCountry: null, sellerAccountId: null, currency };
}

/**
 * What a tip's payment is written with: the fee terms, the extra of a card from the European Economic Area where
 * there is one (Gibraltar), whether it is made in the host's own name, and the money of the tip.
 */
export type TipTerms = { terms: FeeTerms; nearCardBps: number | null; sellerCountry: string | null; sellerAccountId: string | null; currency: PriceCurrency };

/**
 * Whether the fee of a tip with these terms depends on the card that pays it. Then what the host receives is only
 * known once the card is: it is said at the card step, not before (plans/182, decision 12).
 */
export const termsFollowCard = (tip: Pick<TipTerms, "terms" | "nearCardBps">): boolean => tip.terms.foreignCardBps > 0 || (tip.nearCardBps ?? 0) > 0;

/**
 * Everything that decides whether this person may give a tip for this call right now (decision 1),
 * read through `reader`. For anyone but the call's customer nothing more is read.
 */
export async function tipFacts(reader: Reader, viewerId: string, call: Call, now: Date): Promise<TipFacts> {
  const role = roleOnCall(call, viewerId);
  const none: TipFacts = { role, rating: "never", reported: false, blocked: false, refundAsked: false, stars: null, tipThere: false, hostCanReceive: false, customerActive: false, tipsOn: false, stripeReady: false, projectBoxShown: false };
  if (role !== "customer") return none;
  const people = await reader.select({ id: schema.user.id, pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(inArray(schema.user.id, [call.hostId, call.customerId]));
  const host = people.find((person) => person.id === call.hostId);
  const customer = people.find((person) => person.id === call.customerId);
  const [page] = await reader
    .select({ status: schema.hostProfiles.status, hidden: schema.hostProfiles.hidden, handle: schema.hostProfiles.handle, displayName: schema.hostProfiles.displayName, country: schema.hostProfiles.country })
    .from(schema.hostProfiles)
    .where(eq(schema.hostProfiles.userId, call.hostId));
  // A tip for a host in one of the six countries goes straight into the host's own Stripe account (plans/78, part
  // 4): without a payout account that is ready there is nowhere for it to go.
  const [account] = page && hostWayTipTerms(page.country) ? await reader.select({ id: schema.hostSettings.stripeAccountId, ready: schema.hostSettings.payoutsReady }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, call.hostId)) : [{ id: "not needed", ready: true }];
  const [report] = await reader
    .select({ id: schema.reports.id })
    .from(schema.reports)
    .where(or(and(eq(schema.reports.reporterId, call.customerId), eq(schema.reports.reportedId, call.hostId)), and(eq(schema.reports.reporterId, call.hostId), eq(schema.reports.reportedId, call.customerId))))
    .limit(1);
  const [refund] = await reader.select({ id: schema.refundRequests.id }).from(schema.refundRequests).where(eq(schema.refundRequests.callId, call.id)).limit(1);
  // The host's page as everyone may open it (the rule of `publicProfile`): the project's box is only shown then.
  const openPage = page && host && page.status === "approved" && !page.hidden && !host.closedAt ? { handle: page.handle, displayName: page.displayName } : null;
  const attendance = await loadAttendance(call, now, undefined, reader);
  return {
    role,
    // The tip comes with the stars, right after the call (the founder, 14 December 2026; plans/126-tip-at-once.md): also
    // after "End call now", which is how most calls end since plans/116. (Until then a call ended with the button was
    // never asked for a tip, and the others only with the final record. A call ended with the earlier button is never
    // rated, and so never tipped.)
    rating: await ratingStateOf(call, now, reader),
    reported: Boolean(report),
    blocked: await isBlockedEitherWay(call.customerId, call.hostId, reader),
    refundAsked: Boolean(refund),
    stars: await myRating(call.id, viewerId, reader),
    tipThere: await tipThere(reader, call.id),
    // A page she has hidden from search still counts: the call took place. A suspended or declined one does not.
    // (And a tip is in the money of its call: a host who has moved to a country where that money cannot be charged
    // in her name gets no tip for that call. Plans/182: part 11 settles what a move does.)
    hostCanReceive: Boolean(host && page) && !host!.closedAt && !host!.pausedAt && page!.status === "approved" && Boolean(account?.id && account.ready) && canBePaidIn(page!.country, call.currency),
    customerActive: Boolean(customer) && !customer!.closedAt && !customer!.pausedAt,
    tipsOn: await tipsOn(reader),
    stripeReady: stripeConfigured(),
    projectBoxShown: (await askAfterCall({ role: "customer", call, attendance, hostPage: openPage }, reader)) !== null,
  };
}

/** A tip as a page shows it: the tip, and its one payment with where it stands. */
export type TipView = { tip: Contribution; tipCents: number; row: PaymentRow };

/** Whether a hold was ever in place for this payment, or its money was taken. */
const began = (row: PaymentRow): boolean => row.payment.authorisedAt !== null || row.payment.status === "held" || row.payment.status === "taken";

/**
 * The tip of a call that gets a line on the call's page: the newest one that this viewer may see.
 * The customer sees their tip from its card step on, and one that was held and then cancelled.
 * The host and the founder see a tip only once a hold was in place for it (decision 2): a tip that
 * was started and left at the card step is never shown to her.
 */
export async function tipOfCall(callId: string, role: "host" | "customer" | "admin"): Promise<TipView | null> {
  const found = await db.select().from(tips).where(and(eq(tips.kind, "tip"), eq(tips.callId, callId))).orderBy(desc(tips.createdAt));
  for (const tip of found) {
    const [row] = await paymentRows(tip.id);
    if (!row) continue;
    if (began(row) || (role === "customer" && row.payment.status !== "given_up")) return { tip, tipCents: tipReachesHost(tip, row.payment) ?? tip.tipCents ?? tip.amountCents, row };
  }
  return null;
}

/**
 * What the results page of a call shows about tips: the box that asks (for the customer, when the
 * rule says so), and the tip that exists, if this viewer may see one. Only read: showing the box
 * writes nothing.
 */
export async function tipAfterCall(input: { viewerId: string; role: "host" | "customer" | "admin"; call: Call; now: Date }): Promise<{ ask: boolean; tip: TipView | null; terms: FeeTerms; /** The fee of a new tip would follow the card (plans/182, decision 12). */ byCard: boolean }> {
  const tip = await tipOfCall(input.call.id, input.role);
  const ask = input.role === "customer" && whyNoTip(await tipFacts(db, input.viewerId, input.call, input.now)) === null;
  // (What each amount in the box costs depends on the host's country.)
  const own = ask ? await tipTermsOfHost(db, input.call.hostId, asPriceCurrency(input.call.currency)) : null;
  // (No terms: she has moved away from the call's money since the question above was asked. Then nothing is offered.)
  return { ask: ask && own !== null, tip, terms: own?.terms ?? TIP_FEE_TERMS, byCard: own ? termsFollowCard(own) : false };
}

export type GivenTip = TipView & { hostName: string; callId: string; callStartsAt: Date | null };

/** "Tips I gave": a person's tips, the newest first. One that was left at the card step and never paid is not listed. */
export async function tipsBy(contributorId: string): Promise<GivenTip[]> {
  const rows = await db
    .select({ tip: tips, hostName: schema.hostProfiles.displayName, userName: schema.user.name, callStartsAt: schema.calls.startsAt })
    .from(tips)
    .innerJoin(schema.user, eq(schema.user.id, tips.hostId))
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, tips.hostId))
    .leftJoin(schema.calls, eq(schema.calls.id, tips.callId))
    .where(and(eq(tips.kind, "tip"), eq(tips.contributorId, contributorId)))
    .orderBy(desc(tips.createdAt));
  if (rows.length === 0) return [];
  const payments = await db.select().from(pays).where(inArray(pays.contributionId, rows.map((row) => row.tip.id))).orderBy(asc(pays.number));
  const given: GivenTip[] = [];
  for (const row of rows) {
    const payment = payments.find((one) => one.contributionId === row.tip.id);
    if (!payment || !row.tip.callId) continue;
    const view: PaymentRow = { payment, share: null, refundUnderWayCents: 0, refundableCents: 0 };
    if (!began(view) && payment.status === "given_up") continue;
    given.push({ tip: row.tip, tipCents: row.tip.tipCents ?? row.tip.amountCents, row: view, hostName: row.hostName ?? row.userName, callId: row.tip.callId, callStartsAt: row.callStartsAt });
  }
  return given;
}
