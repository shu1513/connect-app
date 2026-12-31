/**
 * A host's FIRST membership, made on the page after a call (plans/199-first-membership-after-a-call.md; the founder,
 * 31 December 2026: a new host "wouldn't have know about this membership feature ... something we can do here to
 * ease the host into it"). Two readings, which write nothing:
 *
 * - `firstMembershipFacts`: what the rule of that page asks (after-call.ts, `createAfterCallOf`).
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
 * The facts of the rule. `able`: she could make a first membership now. `personOpen`: nothing plain stands in the
 * way of inviting this customer afterwards (join.ts, `mustBeOpen`, asks it all again and more): neither account is
 * paused or closed, her page is approved, and she is not paused for missed calls or on hold. `otherGoodCalls`: on how
 * many OTHER calls she, as their host, gave the customer 4 or 5 stars.
 */
export async function firstMembershipFacts(input: { hostId: string; customerId: string; callId: string; now: Date }): Promise<{ able: boolean; personOpen: boolean; otherGoodCalls: number }> {
  const { hostId, customerId, callId, now } = input;
  const [people, [profile], [good]] = await Promise.all([
    db.select({ id: schema.user.id, pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(inArray(schema.user.id, [hostId, customerId])),
    db.select({ status: schema.hostProfiles.status, callsPausedAt: schema.hostProfiles.callsPausedAt, onHoldAt: schema.hostProfiles.onHoldAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)),
    db
      .select({ calls: count() })
      .from(schema.ratings)
      .where(and(eq(schema.ratings.raterId, hostId), eq(schema.ratings.ratedAs, "customer"), gte(schema.ratings.stars, 4), ne(schema.ratings.callId, callId))),
  ]);
  const open = people.length === 2 && people.every((person) => !person.pausedAt && !person.closedAt);
  const personOpen = open && profile?.status === "approved" && !profile.callsPausedAt && !(await holdCounts(db, profile.onHoldAt));
  return { able: personOpen ? (await firstMembershipForm(hostId, now)) !== null : false, personOpen, otherGoodCalls: good?.calls ?? 0 };
}
