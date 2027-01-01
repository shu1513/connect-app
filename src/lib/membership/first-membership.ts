/**
 * A host's FIRST membership, made on the page after a call (plans/199-first-membership-after-a-call.md; the founder,
 * 31 December 2026: a new host "wouldn't have know about this membership feature ... something we can do here to
 * ease the host into it"), and on the page about one person of hers (the founder, 31 December 2026: "Add it").
 * Readings, which write nothing:
 *
 * - `firstMembershipRead` and `firstMembershipFacts`: what the rules of those pages ask (after-call.ts).
 * - `firstMembershipForm`: the form of her Hosting row, for a host who has no membership and could make one now.
 *
 * Making it is the Hosting row's own saving (host-steps.ts, `saveMembership`), which checks everything again.
 */
import "server-only";
import { and, count, eq, gte, inArray, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { stripeConfigured } from "@/lib/payments/stripe";
import { holdCounts } from "@/lib/safety/hold";
import { gatherHostMembership, type HostMembershipPage } from "./host-page";

/** A host who has no membership and could make one now, as her Hosting row would let her; null for anyone else. */
export type FirstMembershipForm = { page: Extract<HostMembershipPage, { closed: false }> & { form: NonNullable<Extract<HostMembershipPage, { closed: false }>["form"]> }; regularPricePer15Cents: number };

/**
 * Her Hosting row's own reading, kept only where it shows the form of a first membership: memberships are open for
 * her, she has none (on or off), nothing stands in the way of offering (a page with a price, her payout account),
 * and her ID is confirmed.
 */
export async function firstMembershipForm(hostId: string, now: Date): Promise<FirstMembershipForm | null> {
  const [[profile], [settings]] = await Promise.all([
    db.select({ pricePer15Cents: schema.hostProfiles.pricePer15Cents }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)),
    db.select({ payoutsReady: schema.hostSettings.payoutsReady }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId)),
  ]);
  if (!profile) return null;
  const page = await gatherHostMembership({ hostId, regularPricePer15Cents: profile.pricePer15Cents, payoutsReady: Boolean(settings?.payoutsReady) && stripeConfigured(), now });
  if (page.closed || !page.open || page.offer || page.cannotOffer || page.idNeeded || !page.form) return null;
  return { page: { ...page, form: page.form }, regularPricePer15Cents: profile.pricePer15Cents };
}

/**
 * What the two rules are decided from, read once (after-call.ts: `createAfterCallOf` for the page after a call,
 * `createForPersonOf` for the page about a person). `hostOpen`: her account is neither paused nor closed, her page
 * is approved, and she is not paused for missed calls or on hold. `openPeople`: those of `customerIds` whose account
 * is neither paused nor closed. Together they say that nothing plain stands in the way of inviting that person
 * afterwards (join.ts, `mustBeOpen`, asks it all again and more). `goodCalls`: on how many calls she, as their host,
 * gave the customer 4 or 5 stars, without the call `exceptCallId`.
 */
export async function firstMembershipRead(input: { hostId: string; customerIds: string[]; exceptCallId: string | null }): Promise<{ hostOpen: boolean; openPeople: ReadonlySet<string>; goodCalls: number }> {
  const { hostId, customerIds, exceptCallId } = input;
  const [people, [profile], [good]] = await Promise.all([
    db.select({ id: schema.user.id, pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(inArray(schema.user.id, [hostId, ...customerIds])),
    db.select({ status: schema.hostProfiles.status, callsPausedAt: schema.hostProfiles.callsPausedAt, onHoldAt: schema.hostProfiles.onHoldAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)),
    // (Found by way of her own calls, which have an index by their host; the ratings have none by who gave them.)
    db
      .select({ calls: count() })
      .from(schema.calls)
      .innerJoin(schema.ratings, and(eq(schema.ratings.callId, schema.calls.id), eq(schema.ratings.raterId, hostId)))
      .where(and(eq(schema.calls.hostId, hostId), eq(schema.ratings.ratedAs, "customer"), gte(schema.ratings.stars, 4), ...(exceptCallId === null ? [] : [ne(schema.calls.id, exceptCallId)]))),
  ]);
  const open = new Set(people.filter((person) => !person.pausedAt && !person.closedAt).map((person) => person.id));
  const hostOpen = open.has(hostId) && profile?.status === "approved" && !profile.callsPausedAt && !(await holdCounts(db, profile.onHoldAt));
  return { hostOpen, openPeople: new Set(customerIds.filter((id) => open.has(id))), goodCalls: good?.calls ?? 0 };
}

/**
 * The facts of the rule of the page after a call. `able`: she could make a first membership now. `personOpen`:
 * nothing plain stands in the way of inviting this customer afterwards. `otherGoodCalls`: on how many OTHER calls
 * she, as their host, gave the customer 4 or 5 stars.
 */
export async function firstMembershipFacts(input: { hostId: string; customerId: string; callId: string; now: Date }): Promise<{ able: boolean; personOpen: boolean; otherGoodCalls: number }> {
  const read = await firstMembershipRead({ hostId: input.hostId, customerIds: [input.customerId], exceptCallId: input.callId });
  const personOpen = read.hostOpen && read.openPeople.has(input.customerId);
  return { able: personOpen ? (await firstMembershipForm(input.hostId, input.now)) !== null : false, personOpen, otherGoodCalls: read.goodCalls };
}
