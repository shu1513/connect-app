/**
 * The founder's list of earnings that still wait at Connect although they should have gone to their host
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 12). The accountant looks at it once a year. It shows:
 *
 *   - every host with an open account whose 90 days without a sign of life are over and who still has earnings
 *     here, whether or not a send was tried;
 *   - every account that is closed (by the founder) or was deleted by its owner, with earnings still here.
 *
 * The oldest money comes first. The app pays nothing to any state by itself, and this list moves no money: it
 * only reads. Money in a host's own Stripe account (her customers' cards are charged in her own name, plans/78) is
 * not on it: it is not at Connect. That goes by each share, not by the host's country (plan 83, part 3, piece 3b): a
 * host who moved to one of those countries and left earnings at Connect is listed with exactly those.
 */
import { and, desc, eq, inArray, like, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { RESERVED } from "@/lib/disputes/takeback-rules";
import { unsentEarnings } from "./collect";
import { silentLongEnough } from "./earnings-reminder-rules";
import { connectWayAccountOf } from "./place";
import { whyStillHere, type WaitingLine } from "./waiting-earnings-rules";

/** The list, oldest money first. */
export async function waitingEarningsList(now: Date): Promise<WaitingLine[]> {
  const unsent = await unsentEarnings(now);
  // Money a bank took back for good (a lost dispute) is not at Connect any more. Its share is never sent, and it is
  // not on this list. (A dispute that is still open keeps its share on the list, as held back.)
  const ids = (pick: (earning: (typeof unsent)[number]) => string | null) => [...new Set(unsent.flatMap((earning) => pick(earning) ?? []))];
  const [paymentIds, monthIds, contributionIds] = [ids((e) => e.payment.id), ids((e) => e.payment.monthId), ids((e) => e.payment.contributionPaymentId)];
  const lost =
    paymentIds.length === 0
      ? []
      : await db
          .select({ paymentId: schema.disputes.paymentId, monthId: schema.disputes.monthId, contributionPaymentId: schema.disputes.contributionPaymentId })
          .from(schema.disputes)
          .where(and(eq(schema.disputes.outcome, "lost"), or(inArray(schema.disputes.paymentId, paymentIds), monthIds.length > 0 ? inArray(schema.disputes.monthId, monthIds) : undefined, contributionIds.length > 0 ? inArray(schema.disputes.contributionPaymentId, contributionIds) : undefined)));
  const gone = new Set(lost.flatMap((dispute) => [dispute.paymentId, dispute.monthId, dispute.contributionPaymentId]).filter((id): id is string => id !== null));
  const earnings = unsent.filter(({ payment }) => !gone.has(payment.id) && !(payment.monthId !== null && gone.has(payment.monthId)) && !(payment.contributionPaymentId !== null && gone.has(payment.contributionPaymentId)));
  const byHost = new Map<string, { waitingCents: number; readyCents: number; oldestAt: Date | null }>();
  for (const earning of earnings) {
    // (Only what Connect holds: a share of a payment made in the host's name is in her own Stripe account.)
    if (!earning.hostId || earning.shareCents <= 0 || earning.payment.sellerCountry !== null) continue;
    const sums = byHost.get(earning.hostId) ?? { waitingCents: 0, readyCents: 0, oldestAt: null };
    sums.waitingCents += earning.shareCents;
    if (earning.heldBack === null) sums.readyCents += earning.shareCents;
    const dated = earning.payment.chargedAt;
    if (dated && (!sums.oldestAt || dated < sums.oldestAt)) sums.oldestAt = dated;
    byHost.set(earning.hostId, sums);
  }
  const hostIds = [...byHost.keys()];
  if (hostIds.length === 0) return [];
  const [people, profiles, owing, tries, emails] = await Promise.all([
    db.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, closedAt: schema.user.closedAt, deletedAt: schema.user.deletedByOwnerAt, lastActiveAt: schema.user.hostLastActiveAt }).from(schema.user).where(inArray(schema.user.id, hostIds)),
    db.select({ userId: schema.hostProfiles.userId, country: schema.hostProfiles.country }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, hostIds)),
    db.select({ hostId: schema.hostDebts.hostId }).from(schema.hostDebts).where(and(inArray(schema.hostDebts.hostId, hostIds), inArray(schema.hostDebts.status, [...RESERVED, "taking"]))),
    db.select().from(schema.uncollectedTries).where(inArray(schema.uncollectedTries.hostId, hostIds)).orderBy(desc(schema.uncollectedTries.claimedAt)),
    db.select({ key: schema.emailOutbox.dedupeKey, sentAt: schema.emailOutbox.sentAt, deliveredAt: schema.emailOutbox.deliveredAt, bouncedAt: schema.emailOutbox.bouncedAt, createdAt: schema.emailOutbox.createdAt }).from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, "could-not-send:%")).orderBy(desc(schema.emailOutbox.createdAt)),
  ]);
  const countryOf = new Map(profiles.map((profile) => [profile.userId, profile.country]));
  const owes = new Set(owing.map((row) => row.hostId));
  const lines: WaitingLine[] = [];
  for (const person of people) {
    const account: WaitingLine["account"] | null = person.deletedAt ? "deleted" : person.closedAt ? "closed" : silentLongEnough(person.lastActiveAt, now) ? "silent" : null;
    if (!account) continue;
    const country = countryOf.get(person.id) ?? null;
    const sums = byHost.get(person.id)!;
    // (The newest first: the lists above are sorted that way.)
    // (A week written down as empty is a note of the weekly payment, plans/209, not a try that failed.)
    const lastTry = tries.find((tried) => tried.hostId === person.id && tried.weekEnded !== "empty") ?? null;
    const mail = emails.find((row) => row.key?.startsWith(`could-not-send:${person.id}:`)) ?? null;
    lines.push({
      hostId: person.id,
      name: person.name,
      email: person.email,
      country,
      account,
      lastActiveAt: person.lastActiveAt,
      ...sums,
      why: whyStillHere({ account, owes: owes.has(person.id), lastTry: lastTry ? { outcome: lastTry.outcome, reason: lastTry.reason } : null }),
      notice: mail ? { sentAt: mail.sentAt, report: mail.bouncedAt ? "bounced" : mail.deliveredAt ? "delivered" : "no report yet" } : null,
      // (The account this money would be sent to: the one linked to her, or the one she left when she moved to one of the six countries.)
      hasPayoutAccount: (await connectWayAccountOf(db, person.id)) !== null,
    });
  }
  const time = (line: WaitingLine) => line.oldestAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
  return lines.sort((a, b) => time(a) - time(b) || a.hostId.localeCompare(b.hostId));
}
