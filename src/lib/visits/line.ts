/**
 * The lines a host reads under "Share my link" (plans/72-page-visits.md, part 1): "Last 7 days: 42 visits to your
 * page · 3 call requests · 1 new member", the 7 days before, and "Visits are an estimate."
 *
 * Call requests and new members are what was asked for and joined in the same days. They are not proof that those
 * exact visitors booked. Nothing else reads the totals: they order no hosts, and there is no page for staff (choice S).
 */
import { and, count, eq, gte, lt, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { askedOfHost } from "@/lib/people/contacts";
import { INSIGHTS_ENGLISH, type InsightsSaid } from "@/lib/home/insights-words";
import { membershipsOnFor, switches } from "@/lib/safety/switches";
import { words } from "@/words/areas";
import { periodsAt, visitLines, type Period, type VisitNumbers } from "./rules";

async function numbersOf(hostId: string, period: Period): Promise<VisitNumbers> {
  const days = schema.pageVisitDays;
  const [[visits], [requests], [members]] = await Promise.all([
    // A sum over at most seven rows.
    db.select({ sum: sql<number>`coalesce(sum(${days.visits}), 0)::int` }).from(days).where(and(eq(days.hostId, hostId), gte(days.day, period.firstDay), lte(days.day, period.lastDay))),
    // Every call someone asked her for in those days, whatever became of it, on the day it was sent to her (choice I).
    // Each request counts: two by the same customer are two. A booking with membership time is not one (plans/161-post-results.md, part 5, H).
    db.select({ count: count() }).from(schema.bookings).where(and(eq(schema.bookings.hostId, hostId), askedOfHost(), gte(schema.bookings.requestedAt, period.from), lt(schema.bookings.requestedAt, period.to))),
    // A membership whose first month began in those days (choice J). Someone who paused and resumed is not new.
    db.select({ count: count() }).from(schema.memberships).where(and(eq(schema.memberships.hostId, hostId), gte(schema.memberships.since, period.from), lt(schema.memberships.since, period.to))),
  ]);
  return { visits: visits.sum, requests: requests.count, members: members.count };
}

/**
 * The lines for one host at this moment, or null while the founder's switch is off. Whoever shows them asks first
 * whether her page is open to all. The phone apps hand in `membersNamed: false` while their own memberships switch
 * is off: their line then names no members (choice K). `said`: the area "insights" in the reader's language (English
 * when left out); the lines that name her members are said in that language too (the area "insights-members").
 */
export async function visitLinesFor(hostId: string, now: Date, options: { membersNamed?: boolean } = {}, said: InsightsSaid = INSIGHTS_ENGLISH): Promise<string[] | null> {
  const onAt = (await switches()).pageVisitsOnAt;
  if (!onAt) return null;
  const { last, before, since } = periodsAt(now, onAt);
  const [lastNumbers, beforeNumbers, [offer], membershipsOn] = await Promise.all([
    numbersOf(hostId, last),
    before ? numbersOf(hostId, before) : null,
    db.select({ on: schema.membershipOffers.on }).from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, hostId)),
    membershipsOnFor(hostId),
  ]);
  // She offers a membership only while the founder's switch covers her too: with it off nobody can join, whatever her own offer says.
  return visitLines({ last: lastNumbers, before: beforeNumbers, offersMembership: offer?.on === true && membershipsOn, since, membersNamed: options.membersNamed }, said, words(said.language, "insights-members"));
}
