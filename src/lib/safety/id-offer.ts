/**
 * A host is shown her choice "Only people who have confirmed their ID." right where she is, once
 * (plans/203-after-a-bad-call.md, part B): worked out at the moment she blocks or reports someone, and read by
 * the two pages that draw it (the page after her call with that person, and the page of her report about them).
 *
 * The rule itself is in `id-offer-rules.ts`. Nothing is written when a page is opened.
 */
import { and, desc, eq, inArray, isNotNull, isNull, lte, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { ID_OFFER, idChoiceOffered } from "./id-offer-rules";
import { isAboutAPost } from "./report-words";

/**
 * Called when `hostId` has just blocked or reported `aboutId`. Writes the offer down if this makes it two
 * different people, without a confirmed ID, within the last calls she hosted; and only for a host whose switch is
 * off and who was never offered it. Says whether it was written.
 */
export async function offerIdChoice(hostId: string, aboutId: string, now: Date): Promise<boolean> {
  const [settings] = await db.select({ on: schema.hostSettings.verifiedOnly, at: schema.hostSettings.idOfferAt }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId));
  if (settings?.on || settings?.at) return false;
  // The calls she hosted that took place, the newest first. (A call that was cancelled never took place.)
  const calls = await db
    .select({ customerId: schema.calls.customerId })
    .from(schema.calls)
    .where(and(eq(schema.calls.hostId, hostId), isNull(schema.calls.cancelledAt), lte(schema.calls.startsAt, now)))
    .orderBy(desc(schema.calls.startsAt))
    .limit(ID_OFFER.calls);
  const lastCustomers = calls.map((call) => call.customerId);
  if (!lastCustomers.includes(aboutId)) return false;
  const people = [...new Set(lastCustomers)];
  const [blocked, reported, confirmed, gone] = await Promise.all([
    db.select({ id: schema.blocks.blockedId }).from(schema.blocks).where(and(eq(schema.blocks.blockerId, hostId), inArray(schema.blocks.blockedId, people))),
    db.select({ id: schema.reports.reportedId, context: schema.reports.context }).from(schema.reports).where(and(eq(schema.reports.reporterId, hostId), inArray(schema.reports.reportedId, people))),
    db.select({ id: schema.identityChecks.userId }).from(schema.identityChecks).where(and(inArray(schema.identityChecks.userId, people), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true))),
    // Someone whose account was deleted has no ID check left to read: they are not counted either way. From the
    // moment they deleted it, not only from the wipe 29 days later: the wipe takes their number off a host's row
    // (wiping.ts), and an offer written in the very moment of the wipe would put it back for good. With the mark
    // read here, the two are 29 days apart (CodeRabbit on pull request 822).
    db.select({ id: schema.user.id }).from(schema.user).where(and(inArray(schema.user.id, people), or(isNotNull(schema.user.deletedByOwnerAt), isNotNull(schema.user.wipedAt)))),
  ]);
  // (A report about a post is about the post: it blocks nobody.)
  const marked = new Set([...blocked.map((row) => row.id), ...reported.filter((row) => !isAboutAPost(row.context)).map((row) => row.id)]);
  if (!idChoiceOffered({ lastCustomers, marked, confirmed: new Set([...confirmed, ...gone].map((row) => row.id)), about: aboutId })) return false;
  // Written once: a second step at the same moment finds it written, and a switch that went on meanwhile stands.
  const written = await db
    .insert(schema.hostSettings)
    .values({ userId: hostId, idOfferAbout: aboutId, idOfferAt: now })
    .onConflictDoUpdate({ target: schema.hostSettings.userId, set: { idOfferAbout: aboutId, idOfferAt: now }, setWhere: and(isNull(schema.hostSettings.idOfferAt), eq(schema.hostSettings.verifiedOnly, false)) })
    .returning({ userId: schema.hostSettings.userId });
  return written.length > 0;
}

/**
 * Whether the page about `aboutId` shows this host her choice: it was offered about that person, and she has not
 * switched it on since (`setVerifiedOnly` takes the person's number away when she does).
 */
export async function idChoiceShownFor(hostId: string, aboutId: string): Promise<boolean> {
  const [settings] = await db.select({ on: schema.hostSettings.verifiedOnly, about: schema.hostSettings.idOfferAbout }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId));
  return !!settings && !settings.on && settings.about === aboutId;
}
