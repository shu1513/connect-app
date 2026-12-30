/**
 * Room for members (the rulebook's "Room for members" and rows 9 to 12 of "The builder's
 * choices"): the time of all of a host's members together can never be more than the host's weekly
 * hours offer in four weeks. Every caller holds the host's calendar lock (locks.ts), so two people
 * cannot both get the last place and a place cannot be given while the hours are being cut.
 */
import { createHash } from "node:crypto";
import { and, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership } from "@/db/schema";
import { comingPauses, type Walk, type WalkMember } from "./coming-pauses";
import { minutesInMonth, monthSpan } from "./month-room";
import { hostMinutesInFourWeeks, minutesHeld, moreTimeOpen, placesKept, priceFloorOf } from "./rules";

type Reader = Pick<typeof db, "select">;

/** What the host's weekly hours offer in four weeks, in minutes. No calendar, or no weekly hours, means no room. */
export async function hostMinutes(reader: Reader, hostId: string): Promise<number> {
  const [calendar] = await reader.select({ userId: schema.hostCalendars.userId }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  if (!calendar) return 0;
  const weekly = await reader.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hostId));
  return hostMinutesInFourWeeks(weekly);
}

/**
 * What her hours hold for a month that starts at `startsAt`, in minutes (plans/191-members-when-dates-are-taken-off.md,
 * rule 1): the smaller of what her usual week offers in four weeks and what really stands on her calendar on the
 * dates of that month, from the minute it starts to the minute it ends, where a date with its own hours counts
 * with those and a date taken off with nothing.
 *
 * Maya is open every Friday from 3:00 PM to 5:00 PM: 8 hours in four weeks. She takes Friday, January 15 off. A
 * month that starts on January 10 holds 6 hours; one that starts on January 20 holds 8. Hours she adds on single
 * dates make up for dates she took off, and never make room for more members than her usual week carries.
 *
 * With no date of its own in the month the usual week decides alone, as it always did: a month is never shorter
 * than four weeks.
 */
export async function hostMinutesForMonth(reader: Reader, hostId: string, startsAt: Date): Promise<number> {
  const [calendar] = await reader.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  if (!calendar) return 0;
  const weekly = await reader.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hostId));
  const usual = hostMinutesInFourWeeks(weekly);
  const span = monthSpan(startsAt, calendar.timeZone);
  const own = await reader
    .select({ day: schema.dayHours.day, hours: schema.dayHours.hours })
    .from(schema.dayHours)
    .where(and(eq(schema.dayHours.hostId, hostId), gte(schema.dayHours.day, span.first), lte(schema.dayHours.day, span.end)));
  if (own.length === 0) return usual;
  return Math.min(usual, minutesInMonth(weekly, own, span));
}

/** One of a host's live memberships (invited, at the card step, active or unpaid), as the counts of room see it. */
type Standing = {
  id: string;
  since: Date;
  /** What it holds of her hours now: an open invitation its time; a member the largest of this month's time, the agreed next month's, and an open offer of more time (rules.ts, minutesHeld). */
  held: number;
  /** The agreed time of a next month, for a member who wants one (no stop of any kind); with an open offer of less time, that smaller time. Otherwise 0. */
  next: number;
  /** What an open offer of more time would add to that next month. 0 without one. */
  add: number;
  customerId: string;
  /** The host chose this member to give way first (plans/191, rule 2). */
  givesWay: boolean;
  /** The month that choice is for: the day it would start. */
  giveWayFrom: Date | null;
  /** What she wrote to this member with that choice, or null. */
  giveWayNote: string | null;
  /** When a next month would start: the end of the month they are in, when it has one. */
  monthEndsAt: Date | null;
};

/** Every live membership of the host with what it counts for. The one reading behind every count below, so they cannot drift apart. */
async function standing(reader: Reader, hostId: string, now: Date): Promise<Standing[]> {
  const m = schema.memberships;
  const month = schema.membershipMonths;
  const rows = await reader
    .select({
      id: m.id,
      status: m.status,
      since: m.since,
      createdAt: m.createdAt,
      currentMonthId: m.currentMonthId,
      customerId: m.customerId,
      giveWayFrom: m.giveWayFrom,
      giveWayNote: m.giveWayNote,
      ownMinutes: m.ownMinutes,
      inviteMinutes: m.inviteMinutes,
      inviteExpiresAt: m.inviteExpiresAt,
      memberStoppedAt: m.memberStoppedAt,
      hostStoppedAt: m.hostStoppedAt,
      offerStoppedAt: m.offerStoppedAt,
      offerId: m.offerId,
      offeredMinutes: m.offeredMinutes,
      moreOfferId: m.moreOfferId,
      moreOfferMonthId: m.moreOfferMonthId,
      moreOfferMinutes: m.moreOfferMinutes,
      monthId: month.id,
      monthStatus: month.status,
      monthEndsAt: month.endsAt,
      monthMinutes: month.includedMinutes,
    })
    .from(m)
    .leftJoin(month, eq(month.id, m.currentMonthId))
    .where(and(eq(m.hostId, hostId), inArray(m.status, ["invited", "joining", "active", "unpaid"])));
  return rows.map((row) => {
    const since = row.since ?? row.createdAt;
    const who = { customerId: row.customerId, givesWay: row.giveWayFrom !== null, giveWayFrom: row.giveWayFrom, giveWayNote: row.giveWayNote, monthEndsAt: row.monthEndsAt };
    if (row.status === "invited") return { id: row.id, since, held: row.inviteExpiresAt && row.inviteExpiresAt > now ? (row.inviteMinutes ?? 0) : 0, next: 0, add: 0, ...who };
    const moreOpen = moreTimeOpen(row, row.monthId ? { id: row.monthId, status: row.monthStatus ?? "", endsAt: row.monthEndsAt } : null, now);
    const own = row.ownMinutes ?? 0;
    const wants = (row.status === "active" || row.status === "unpaid") && !row.memberStoppedAt && !row.hostStoppedAt && !row.offerStoppedAt && own > 0;
    return {
      id: row.id,
      since,
      held: minutesHeld({ monthMinutes: row.monthMinutes, ownMinutes: row.ownMinutes, moreOpen }),
      // A member with an open offer of less time counts with the smaller time (the rulebook's row 11): that is the time they can still say yes to.
      next: wants ? ((row.offerId ? row.offeredMinutes : null) ?? own) : 0,
      add: wants && moreOpen !== null ? Math.max(0, moreOpen - own) : 0,
      ...who,
    };
  });
}

/**
 * Everything the host has already promised, in minutes, each with its own agreed time: every
 * member whose month is running or held (also one whose renewal is stopped) or whose payment is
 * being tried or who is at the card step, and every open invitation. Paused and ended memberships
 * do not count. A member who has accepted more time counts with that bigger time from that moment,
 * and one with an open offer of more time counts with the time offered (plans/133): the room is
 * kept while they think about it. `except` leaves one membership out (the one that is being asked about).
 */
export async function promisedMinutes(reader: Reader, hostId: string, now: Date, except?: string): Promise<number> {
  return (await standing(reader, hostId, now)).reduce((sum, row) => (row.id === except ? sum : sum + row.held), 0);
}

/** How many minutes are free for someone new, by her usual week: for an invitation, which promises a place and starts no month. */
export async function roomLeft(reader: Reader, hostId: string, now: Date, except?: string): Promise<number> {
  return (await hostMinutes(reader, hostId)) - (await promisedMinutes(reader, hostId, now, except));
}

/**
 * How many minutes are free for a month that starts at `startsAt`, for someone who joins or resumes: the hours that
 * really stand on her calendar in that month (hostMinutesForMonth), less everything already promised. So nobody
 * starts a month, and pays for it, while she has taken its dates off.
 */
export async function roomLeftForMonth(reader: Reader, hostId: string, startsAt: Date, now: Date, except?: string): Promise<number> {
  return (await hostMinutesForMonth(reader, hostId, startsAt)) - (await promisedMinutes(reader, hostId, now, except));
}

/**
 * Whether this member keeps their place for a next month: the one calculation of rules.ts
 * (placesKept), over every member of the host who wants a next month, with the host's hours as
 * they stand for the month that is about to start. A member whose renewal is stopped by either side does not want one. A member with
 * an open offer of less time counts with the smaller time, and one whose payment is being tried
 * keeps their turn. An offer of MORE time that was not accepted is no part of it: it never costs
 * anyone a place, and never the member it was made to.
 */
export async function keepsPlace(reader: Reader, membership: Pick<Membership, "id" | "hostId">, now: Date = new Date(), startsAt: Date = now): Promise<boolean> {
  // The month that is about to start (`startsAt`) is counted with the hours that really stand on her calendar in it (plans/191, rule 1).
  const kept = placesKept({ hostMinutes: await hostMinutesForMonth(reader, membership.hostId, startsAt), members: await wantingNextMonth(reader, membership.hostId, now) });
  return kept.has(membership.id);
}

/**
 * Every member of the host who wants a next month, with their agreed time and since when they have been
 * a member. A member with an open offer of less time counts with the smaller time (the rulebook's
 * row 11): that is the time they can still say yes to.
 */
async function wantingNextMonth(reader: Reader, hostId: string, now: Date = new Date()): Promise<Array<{ id: string; since: Date; minutes: number; givesWay: boolean }>> {
  return (await standing(reader, hostId, now)).filter((row) => row.next > 0).map((row) => ({ id: row.id, since: row.since, minutes: row.next, givesWay: row.givesWay }));
}

/** A member in the look ahead, with whose membership it is. */
export type AheadMember = WalkMember & { customerId: string; /** What she wrote to this member when she chose them before, or null. */ wrote: string | null };
/** One look ahead: what it found, every member it walked, and the hours it read (null for a host with no calendar or no member who wants a next month). */
export type Ahead = { walk: Walk; members: AheadMember[]; hours: { weekly: Array<{ weekday: number; startMinute: number; endMinute: number }>; own: Array<{ day: string; hours: Array<{ startMinute: number; endMinute: number }> }>; timeZone: string } | null };

/**
 * The look ahead of plans/191, rule 2: who would be paused, and when, with her hours as `reader` sees them (inside
 * a Save: as they would be), and every member who wants a next month. It reads and decides nothing; a renewal counts
 * again when the month ends. The caller holds the host's calendar lock when it is about to save.
 */
export async function lookAhead(reader: Reader, hostId: string, now: Date): Promise<Ahead> {
  const [calendar] = await reader.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  const members: AheadMember[] = (await standing(reader, hostId, now))
    .filter((row) => row.next > 0)
    // A month that is over and waits for its renewal, or a payment that is being tried: the next month would start now.
    .map((row) => ({ id: row.id, customerId: row.customerId, since: row.since, minutes: row.next, givesWay: row.givesWay, giveWayFrom: row.giveWayFrom, wrote: row.givesWay ? row.giveWayNote : null, nextStart: row.monthEndsAt && row.monthEndsAt > now ? row.monthEndsAt : now }));
  if (!calendar || members.length === 0) return { walk: { pauses: [], short: [] }, members, hours: null };
  const weekly = await reader.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hostId));
  const today = monthSpan(now, calendar.timeZone).first;
  const own = await reader.select({ day: schema.dayHours.day, hours: schema.dayHours.hours }).from(schema.dayHours).where(and(eq(schema.dayHours.hostId, hostId), gte(schema.dayHours.day, today)));
  const hours = { weekly, own, timeZone: calendar.timeZone };
  return { walk: comingPauses({ ...hours, members }), members, hours };
}

/**
 * The step for dates she took off, worked out and not saved (plans/191, rule 2): who would be paused and when, what
 * is missing in which month, and the members she chooses among (the ones with a coming month of their own that does
 * not hold everyone), the longest-standing first. A member she chose before, or who would be paused, starts on "pause".
 */
export type DatesCut = {
  pauses: Array<{ membershipId: string; customerId: string; first: string; last: string; missing: number }>;
  members: Array<{ membershipId: string; customerId: string; minutes: number; /** The day a pause would come: the end of their month. */ at: Date; suggested: "keep" | "pause"; /** What she wrote to them when she chose them before: their field starts on it. */ wrote: string | null }>;
  timeZone: string;
  /** The state this was worked out from. Saving takes it back and refuses if it no longer fits. */
  mark: string;
};

export function datesCutOf(ahead: Ahead): DatesCut {
  const { walk, members } = ahead;
  const who = new Map(members.map((member) => [member.id, member]));
  const paused = new Map(walk.pauses.map((pause) => [pause.id, pause]));
  const timeZone = ahead.hours?.timeZone ?? "UTC";
  // (With the day each "Pause on …" names: not the moment, which is "now" for a month that is over and would differ at every look.)
  const mark = createHash("sha256")
    .update(JSON.stringify({ pauses: walk.pauses.map((pause) => [pause.id, pause.first, pause.missing]), short: walk.short.map((one) => [one.id, monthSpan(paused.get(one.id)?.at ?? one.at, timeZone).first]), members: members.map((member) => [member.id, member.minutes, member.givesWay]) }))
    .digest("hex")
    .slice(0, 24);
  return {
    pauses: walk.pauses.map((pause) => ({ membershipId: pause.id, customerId: who.get(pause.id)!.customerId, first: pause.first, last: pause.last, missing: pause.missing })),
    members: walk.short
      .map((one) => ({ member: who.get(one.id)!, at: paused.get(one.id)?.at ?? one.at }))
      .sort((a, b) => a.member.since.getTime() - b.member.since.getTime() || (a.member.id < b.member.id ? -1 : 1))
      .map(({ member, at }) => ({ membershipId: member.id, customerId: member.customerId, minutes: member.minutes, at, suggested: member.givesWay || paused.has(member.id) ? ("pause" as const) : ("keep" as const), wrote: member.wrote })),
    timeZone,
    mark,
  };
}

/** The most a host can write to a member she pauses with that step. */
export const GIVE_WAY_NOTE_MOST = 300;

/**
 * Her choices in that step, saved (the caller holds her calendar's lock, and has applied her hours): "pause" marks
 * a member to give way first, with her message; "keep" takes the mark off. Members she was not asked about keep
 * theirs. Refused, with nothing written, when the look ahead with these choices would still pause someone she
 * keeps. Nothing is sent to anybody: a renewal counts again when the month ends.
 */
export async function saveDateChoices(tx: Pick<typeof db, "select" | "update">, hostId: string, ahead: Ahead, choices: { mark: string; members: Array<{ membershipId: string; choice: "keep" | "pause"; note?: string }> }, refusals: { stale: () => Error; chooseForEach: () => Error; keptNoFit: () => Error }): Promise<void> {
  const cut = datesCutOf(ahead);
  if (choices.mark !== cut.mark || !ahead.hours) throw refusals.stale();
  const chosen = new Map(choices.members.map((one) => [one.membershipId, one.choice]));
  if (cut.members.some((member) => !chosen.has(member.membershipId))) throw refusals.chooseForEach();
  const asked = new Set(cut.members.map((member) => member.membershipId));
  // Her choice is for the month the step named ("Pause on January 10"): the look ahead counts with exactly what is stored below.
  const from = new Map(cut.members.map((member) => [member.membershipId, member.at]));
  const members = ahead.members.map((member) => (asked.has(member.id) ? { ...member, givesWay: chosen.get(member.id) === "pause", giveWayFrom: chosen.get(member.id) === "pause" ? from.get(member.id)! : null } : member));
  const again = comingPauses({ ...ahead.hours, members });
  const marked = new Set(members.filter((member) => member.givesWay).map((member) => member.id));
  if (again.pauses.some((pause) => !marked.has(pause.id))) throw refusals.keptNoFit();
  // Each member she pauses has their own message (the founder, 29 December 2026): what stands in their field is what is stored, an empty field nothing.
  const wrote = new Map(
    choices.members.map((one) => {
      const note = typeof one.note === "string" ? one.note.replace(/\s+/g, " ").trim().slice(0, GIVE_WAY_NOTE_MOST) : "";
      return [one.membershipId, note === "" ? null : note];
    }),
  );
  for (const member of [...cut.members].sort((a, b) => (a.membershipId < b.membershipId ? -1 : 1))) {
    const pause = chosen.get(member.membershipId) === "pause";
    await tx
      .update(schema.memberships)
      .set(pause ? { giveWayFrom: member.at, giveWayNote: wrote.get(member.membershipId) ?? null } : { giveWayFrom: null, giveWayNote: null })
      .where(and(eq(schema.memberships.id, member.membershipId), eq(schema.memberships.hostId, hostId)));
  }
}

/** What the host's members need of her hours for their next months, in minutes. A cut in hours may not go below this. */
export async function minutesMembersNeed(reader: Reader, hostId: string): Promise<number> {
  return (await wantingNextMonth(reader, hostId)).reduce((sum, member) => sum + member.minutes, 0);
}

/**
 * The lowest regular price this host may have (the rulebook's "Changing the membership"): the
 * member price of a membership that is switched on, and the price of every month that is running,
 * held or still being paid for. Zero when nothing stands in the way. The caller holds the host's
 * calendar lock.
 *
 * `money` is the money of the price being judged (plans/182-a-hosts-own-currency.md, part 11): then only a member
 * price and months in that money count. Tom moved from Sydney to London and types a price in US dollars: Mia's
 * running month at A$20.00 says nothing about how low it may be. Left out: every month counts, as it always did.
 */
export async function memberPriceFloor(reader: Reader, hostId: string, money?: string): Promise<number> {
  const [offer] = await reader.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, hostId));
  const open = await reader
    .select({ price: schema.membershipMonths.pricePer15Cents, currency: schema.membershipMonths.currency })
    .from(schema.membershipMonths)
    .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .where(and(eq(schema.memberships.hostId, hostId), inArray(schema.membershipMonths.status, ["to_pay", "held", "running"]), isNull(schema.membershipMonths.endedHow)));
  return priceFloorOf(offer, open, money);
}


/**
 * How much time this member's next month could have at the most, in minutes, as the host's hours and her other
 * promises stand: the smaller of two counts. Beside everything she has promised now (the others' months, the bigger
 * times they have accepted or been offered, open invitations and people at the card step), and beside the others'
 * next months with what their open offers of more time would add. The member's own time and own open offer are
 * left out: this is what is there for them.
 */
export async function mostTimeFor(reader: Reader, membership: Pick<Membership, "id" | "hostId">, now: Date = new Date()): Promise<{ now: number; nextMonths: number }> {
  const [hours, rows] = await Promise.all([hostMinutes(reader, membership.hostId), standing(reader, membership.hostId, now)]);
  const others = rows.filter((row) => row.id !== membership.id);
  return { now: hours - others.reduce((sum, row) => sum + row.held, 0), nextMonths: hours - others.reduce((sum, row) => sum + row.next + row.add, 0) };
}

/** The same for every live membership of a host at once, as the smaller of the two counts: for the list of times her page offers. */
export async function mostTimeForEach(reader: Reader, hostId: string, now: Date): Promise<Map<string, number>> {
  const [hours, rows] = await Promise.all([hostMinutes(reader, hostId), standing(reader, hostId, now)]);
  const held = rows.reduce((sum, row) => sum + row.held, 0);
  const next = rows.reduce((sum, row) => sum + row.next + row.add, 0);
  return new Map(rows.map((row) => [row.id, hours - Math.max(held - row.held, next - row.next - row.add)]));
}

/**
 * Whether there is room for this member's next month, with this much time, BESIDE everyone who
 * already wants one: for switching a stopped renewal back on, and for taking back an offer of
 * less time. Stricter than the safety net on purpose: bringing one member back must never be what
 * costs another member their place, however long either has been a member. What the others' open
 * offers of more time would add is kept free too.
 */
export async function wouldKeepPlace(reader: Reader, membership: Pick<Membership, "id" | "hostId">, minutes: number, now: Date = new Date()): Promise<boolean> {
  return minutes <= (await mostTimeFor(reader, membership, now)).nextMonths;
}

/**
 * Whether this bigger time fits for this member (plans/133): by BOTH counts. The first is what protects an open
 * invitation and someone at the card step; the second is what protects the other members' next months.
 */
export async function fitsMoreTime(reader: Reader, membership: Pick<Membership, "id" | "hostId">, minutes: number, now: Date): Promise<boolean> {
  const most = await mostTimeFor(reader, membership, now);
  return minutes <= Math.min(most.now, most.nextMonths);
}

export type CutMember = {
  membershipId: string;
  customerId: string;
  since: Date;
  /** Their own time, which a next month would have. */
  minutes: number;
  /** The smaller time of an offer that is still open, or null. */
  openOfferMinutes: number | null;
  /** Their month has started (running, or held): only then can they be offered less time. */
  monthStarted: boolean;
  /** Their current month is still to be paid (a payment that failed, or a renewal being taken right now): they can be kept, or paused at once, which cancels that payment. Judged by the month, as saving does. */
  openPayment: boolean;
  /** What the page starts with: the newest members are set to "pause" until the others fit. */
  suggested: "keep" | "pause";
};

export type Cut = {
  /** What the host's weekly hours offer in four weeks after the change. */
  hoursAfter: number;
  /** What her members need for their next months, as things stand. */
  needed: number;
  /** What she still owes this month: months that have started go on whatever she chooses. */
  owedThisMonth: number;
  /** Every member who would get a next month, the longest-standing first. */
  members: CutMember[];
  /** Members whose renewal is already stopped: leaving anyway, no choice needed. */
  leaving: string[];
  /** Open invitations that no longer fit beside what she owes, and would be taken back (the oldest stay first). */
  invitationsTakenBack: string[];
  /** The memberships whose open offer of more time no longer fits, and would be taken back (plans/133). They give way first. */
  moreOffersTakenBack: string[];
  /** The state this was worked out from. Saving takes it back and refuses if it no longer fits. */
  mark: string;
};

/**
 * What a cut in hours would need, worked out WITHOUT saving anything (the rulebook's "When a host
 * later offers fewer hours"). `reader` already sees the hours as they would be. The caller holds
 * the host's calendar lock when it is about to save.
 */
export async function workOutCut(reader: Reader, hostId: string, now: Date): Promise<Cut> {
  const hoursAfter = await hostMinutes(reader, hostId);
  const rows = await reader
    .select({ membership: schema.memberships, monthStatus: schema.membershipMonths.status, monthMinutes: schema.membershipMonths.includedMinutes, monthEndsAt: schema.membershipMonths.endsAt })
    .from(schema.memberships)
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.memberships.currentMonthId))
    .where(and(eq(schema.memberships.hostId, hostId), inArray(schema.memberships.status, ["invited", "joining", "active", "unpaid"])))
    .orderBy(schema.memberships.id);

  const paying = rows.filter(({ membership }) => membership.status === "active" || membership.status === "unpaid");
  const stopped = (membership: Membership) => Boolean(membership.memberStoppedAt || membership.hostStoppedAt || membership.offerStoppedAt);
  const wanting = paying.filter(({ membership }) => !stopped(membership) && (membership.ownMinutes ?? 0) > 0);
  const members: CutMember[] = wanting
    .map(({ membership, monthStatus, monthEndsAt }) => ({
      membershipId: membership.id,
      customerId: membership.customerId,
      since: membership.since ?? membership.createdAt,
      minutes: membership.ownMinutes ?? 0,
      openOfferMinutes: membership.offerId ? membership.offeredMinutes : null,
      // Started, and not yet over: an offer of less time must still be answerable (strictly before the month's end).
      monthStarted: (monthStatus === "running" || monthStatus === "held") && Boolean(monthEndsAt && monthEndsAt > now),
      openPayment: monthStatus === "to_pay",
      suggested: "keep" as "keep" | "pause",
    }))
    .sort((a, b) => a.since.getTime() - b.since.getTime() || (a.membershipId < b.membershipId ? -1 : 1));
  const counted = (member: CutMember) => member.openOfferMinutes ?? member.minutes;
  const needed = members.reduce((sum, member) => sum + counted(member), 0);
  // To start with, the newest members are set to "pause" until the others fit.
  let left = needed;
  for (const member of [...members].reverse()) {
    if (left <= hoursAfter) break;
    member.suggested = "pause";
    left -= counted(member);
  }

  // What is owed now: every month that has started, every payment being tried, every joining at its card step.
  const owing = rows.filter(({ membership }) => membership.status !== "invited");
  const owedThisMonth = owing.reduce((sum, { membership, monthMinutes }) => sum + (monthMinutes ?? membership.ownMinutes ?? 0), 0);
  // What those members hold of her hours now, which is what an invitation and an offer must fit beside: a member
  // who has accepted more time holds that bigger time from that moment (the larger of the two, as in `standing`).
  const heldNow = owing.reduce((sum, { membership, monthMinutes }) => sum + minutesHeld({ monthMinutes, ownMinutes: membership.ownMinutes, moreOpen: null }), 0);
  const invitations = rows.filter(({ membership }) => membership.status === "invited" && membership.inviteExpiresAt && membership.inviteExpiresAt > now).sort((a, b) => (a.membership.invitedAt?.getTime() ?? 0) - (b.membership.invitedAt?.getTime() ?? 0));

  // Open offers of more time (plans/133) give way before anything else: one stays only if, with it, everything she
  // has promised still fits by both counts (what is held now with every open invitation, and her members' next
  // months). The oldest stay first. So no invitation is taken back, and no member is asked to give anything up,
  // to keep an offer that was not accepted.
  const invited = invitations.reduce((sum, { membership }) => sum + (membership.inviteMinutes ?? 0), 0);
  let roomNow = hoursAfter - heldNow - invited;
  let roomNext = hoursAfter - needed;
  let offersKept = 0;
  const moreOffersTakenBack: string[] = [];
  const offers = wanting
    .map(({ membership, monthStatus, monthEndsAt, monthMinutes }) => ({ membership, monthMinutes, open: moreTimeOpen(membership, membership.currentMonthId && monthStatus ? { id: membership.currentMonthId, status: monthStatus, endsAt: monthEndsAt } : null, now) }))
    .filter((offer) => offer.open !== null)
    .sort((a, b) => (a.membership.moreOfferedAt?.getTime() ?? 0) - (b.membership.moreOfferedAt?.getTime() ?? 0) || (a.membership.id < b.membership.id ? -1 : 1));
  for (const { membership, monthMinutes, open } of offers) {
    // What the offer adds to what this member holds now (nothing, while this month is still the bigger), and to their next month.
    const addsNow = Math.max(0, open! - minutesHeld({ monthMinutes, ownMinutes: membership.ownMinutes, moreOpen: null }));
    const addsNext = Math.max(0, open! - (membership.ownMinutes ?? 0));
    if (addsNow <= roomNow && addsNext <= roomNext) {
      roomNow -= addsNow;
      roomNext -= addsNext;
      offersKept += addsNow;
    } else moreOffersTakenBack.push(membership.id);
  }

  // Invitations give way before members: the ones that still fit beside what is held stay, the oldest first.
  let room = hoursAfter - heldNow - offersKept;
  const invitationsTakenBack: string[] = [];
  for (const { membership } of invitations) {
    const minutes = membership.inviteMinutes ?? 0;
    if (minutes <= room) room -= minutes;
    else invitationsTakenBack.push(membership.id);
  }

  const mark = createHash("sha256")
    .update(JSON.stringify({ hoursAfter, invitationsTakenBack, moreOffersTakenBack, rows: rows.map(({ membership, monthStatus, monthEndsAt }) => [membership.id, membership.status, membership.ownMinutes, membership.ownPricePer15Cents, membership.memberStoppedAt?.getTime() ?? null, membership.hostStoppedAt?.getTime() ?? null, membership.offerStoppedAt?.getTime() ?? null, membership.offerId, membership.inviteId, membership.currentMonthId, monthStatus, monthEndsAt?.getTime() ?? null, membership.moreOfferId]) }))
    .digest("hex")
    .slice(0, 24);
  return { hoursAfter, needed, owedThisMonth, members, leaving: paying.filter(({ membership }) => stopped(membership)).map(({ membership }) => membership.id), invitationsTakenBack, moreOffersTakenBack, mark };
}

/** Whether a cut touches someone, so that the host is shown the step before anything is saved: members who no longer fit, an invitation that would be taken back, or an offer of more time that would be. */
export function cutTouchesSomeone(cut: Cut): boolean {
  return cut.needed > cut.hoursAfter || cut.invitationsTakenBack.length > 0 || cut.moreOffersTakenBack.length > 0;
}
