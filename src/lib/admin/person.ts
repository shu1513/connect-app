/**
 * Everything staff see about one person, on one page (plans/178-admin-for-a-support-team.md, part 1): who they are
 * and where their account stands, and seven lists, newest first: their calls (with each call's money), their
 * requests that did not become a call, memberships, tips and contributions, reports, the emails written to them, and
 * what staff did to their account. It only reads. Nothing here checks who asks: the page does (`requireAdmin`).
 */
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { moneysText, sumByMoney } from "@/lib/home/money";
import { unsentEarnings } from "@/lib/payments/collect";
import { photosForAdmin } from "@/lib/profiles/photo";
import { callIsOver } from "@/lib/ratings/rules";
import { identityState } from "@/lib/safety/identity";
import { signInWaysOf } from "@/lib/facebook-sign-in-store";
import { PERSON_LIST_PAGE, PERSON_LIST_SHORT, type PersonList } from "./search-rules";

export type PersonFacts = {
  id: string;
  name: string;
  /** The name they signed up with, where their display name is another one by now (plans/204-one-display-name.md). */
  signedUpAs: string | null;
  email: string;
  emailConfirmed: boolean;
  /** The ways this account signs in, by the login tool's names: "credential" (a password), "google", "facebook". */
  signInWays: string[];
  joinedAt: Date;
  pausedAt: Date | null;
  pausedReason: string | null;
  closedAt: Date | null;
  closedReason: string | null;
  /** The person deleted the account themselves: it is never opened again. */
  deletedByOwner: boolean;
  /** The person deleted the account and their details were removed: nothing about them is written down any more. */
  detailsRemoved: boolean;
  /** An admin's own account can be neither paused nor closed here. */
  admin: boolean;
  host: HostFacts | null;
};

export type HostFacts = {
  handle: string;
  displayName: string;
  about: string;
  status: string;
  hidden: boolean;
  /** Her own choice "Unlisted": her page opens with its address and is in no search (plans/188-unlisted-page.md). */
  unlisted: boolean;
  country: string;
  lastActiveAt: Date | null;
  /** Paused from taking calls, for missed calls or for being away (plans/99, plans/155). */
  callsPausedAt: Date | null;
  callsPauseLift: string | null;
  callsPauseReason: string | null;
  /** On hold after a second report "Someone else took my call" (plans/179, part 3). */
  onHoldAt: Date | null;
  identity: { passed: boolean; checkId: string | null; verifiedName: string | null };
  /** Her confirmed Instagram, YouTube or TikTok accounts. */
  accounts: { id: string; network: string; nameKey: string; url: string }[];
  /** The photo she has now, when it can still be removed (one that was removed and reported is not it). */
  photoId: string | null;
  /**
   * Charged, hers, and not yet sent to her, written out: added up in each money by itself, never across two
   * (plans/182, rule 4; part 12), the money of her price today first. "$29.36", and for a host with two moneys
   * "$300.00 + A$120.00".
   */
  notCollected: string;
};

/** The person, or null when no account has that number. */
export async function personFacts(id: string, now: Date): Promise<PersonFacts | null> {
  const [person] = await db.select().from(schema.user).where(eq(schema.user.id, id));
  if (!person) return null;
  const [[admin], [profile], signInWays] = await Promise.all([
    db.select({ userId: schema.admins.userId }).from(schema.admins).where(eq(schema.admins.userId, id)),
    db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, id)),
    signInWaysOf(id),
  ]);
  let host: HostFacts | null = null;
  if (profile) {
    const [identity, accounts, photos, earnings] = await Promise.all([
      identityState(id),
      db
        .select({ id: schema.socialAccounts.id, network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey, url: schema.socialAccounts.url })
        .from(schema.socialAccounts)
        .where(and(eq(schema.socialAccounts.userId, id), isNotNull(schema.socialAccounts.confirmedAt)))
        .orderBy(schema.socialAccounts.network),
      photosForAdmin([id]),
      unsentEarnings(now, id),
    ]);
    host = {
      handle: profile.handle,
      displayName: profile.displayName,
      about: profile.about,
      status: profile.status,
      hidden: profile.hidden,
      unlisted: profile.unlisted,
      country: profile.country,
      lastActiveAt: person.hostLastActiveAt,
      callsPausedAt: profile.callsPausedAt,
      callsPauseLift: profile.callsPauseLift,
      callsPauseReason: profile.callsPauseReason,
      onHoldAt: profile.onHoldAt,
      identity: { passed: identity.passed, checkId: identity.checkId, verifiedName: identity.verifiedName },
      accounts,
      photoId: photos.find((photo) => !photo.lockedAt)?.id ?? null,
      notCollected: moneysText(sumByMoney(earnings.map((earning) => ({ cents: earning.shareCents, currency: earning.payment.currency })), profile.priceCurrency), profile.priceCurrency),
    };
  }
  return {
    id: person.id,
    name: person.name,
    signedUpAs: person.signupName !== null && person.signupName !== person.name ? person.signupName : null,
    email: person.email,
    emailConfirmed: person.emailVerified,
    signInWays,
    joinedAt: person.createdAt,
    pausedAt: person.pausedAt,
    pausedReason: person.pausedReason,
    closedAt: person.closedAt,
    closedReason: person.closedReason,
    deletedByOwner: person.deletedByOwnerAt !== null,
    detailsRemoved: person.wipeFinishedAt !== null,
    admin: Boolean(admin),
    host,
  };
}

/** The other person of a call, a request, a membership or a payment: who they are, and which of the two this person is. */
type Other = { role: "host" | "customer"; otherId: string; otherName: string };

export type CallRow = Other & {
  id: string;
  startsAt: Date;
  minutes: number;
  state: "cancelled" | "booked" | "ended";
  /** The money of the call, in which the three sums below are (plans/182, part 10). */
  currency: string;
  chargedCents: number;
  refundedCents: number;
  /** Still held on the card (or set aside from a membership), not taken. */
  heldCents: number;
  /** Booked, in part or whole, with a membership's time. The three sums above are the card's only. */
  memberTime: boolean;
  /** Some or all of that time was given back. */
  memberTimeBack: boolean;
};
/** `payAfter`: a call with no fixed length, paid by the minute after it. Its `totalCents` is only its first stretch, so its price is its rate. */
export type RequestRow = Other & { id: string; startsAt: Date; totalCents: number; payAfter: boolean; pricePer15Cents: number; /** The money the request was made in (plans/182). */ currency: string; stage: string };
export type MembershipRow = Other & { id: string; status: string };
export type SupportRow = Other & { id: string; kind: string; amountCents: number; /** The money of the amount: a tip's is the money of its call (plans/182, part 8). */ currency: string; status: string; createdAt: Date };
export type ReportRow = { reference: number; side: "about" | "by"; reason: string; status: string; createdAt: Date };
/** `bounced`: the sending service took the email and reported later that it did not arrive. */
export type EmailRow = { id: string; subject: string; createdAt: Date; status: string; bounced: boolean; lastError: string | null };
export type HistoryRow = { id: string; createdAt: Date; adminName: string; action: string; detail: string };

type Listed<Row> = { total: number; rows: Row[] };
export type PersonLists = {
  calls: Listed<CallRow>;
  requests: Listed<RequestRow>;
  memberships: Listed<MembershipRow>;
  support: Listed<SupportRow>;
  reports: Listed<ReportRow>;
  emails: Listed<EmailRow>;
  history: Listed<HistoryRow>;
};

async function namesOf(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const rows = await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, unique));
  return new Map(rows.map((row) => [row.id, row.name]));
}

/**
 * The person's lists. Each holds its newest lines and how many there are in all. With `whole`, only that list is
 * read, one page of it; without, the first lines of every list.
 */
export async function personLists(person: { id: string; email: string; joinedAt: Date }, opts: { whole: PersonList | null; page: number; now: Date }): Promise<PersonLists> {
  const { id } = person;
  /** How much of a list is read: nothing when another list is shown whole. */
  const cut = (list: PersonList) => (opts.whole === null ? { limit: PERSON_LIST_SHORT, offset: 0 } : opts.whole === list ? { limit: PERSON_LIST_PAGE, offset: (opts.page - 1) * PERSON_LIST_PAGE } : null);
  const none = { total: 0, rows: [] };

  const calls = async (): Promise<Listed<CallRow>> => {
    const where = or(eq(schema.calls.hostId, id), eq(schema.calls.customerId, id));
    const part = cut("calls");
    if (!part) return none;
    const [[counted], rows] = await Promise.all([
      db.select({ total: count() }).from(schema.calls).where(where),
      db.select().from(schema.calls).where(where).orderBy(desc(schema.calls.startsAt), desc(schema.calls.id)).limit(part.limit).offset(part.offset),
    ]);
    const money = rows.length
      ? await db
          .select({
            callId: schema.payments.callId,
            // Money on the card only: a membership's time has a worth in money too, but nothing was charged for it.
            charged: sql<number>`coalesce(sum(${schema.payments.chargedCents}) filter (where ${schema.payments.kind} = 'card'), 0)::int`,
            refunded: sql<number>`coalesce(sum(${schema.payments.refundedCents}) filter (where ${schema.payments.kind} = 'card'), 0)::int`,
            held: sql<number>`coalesce(sum(${schema.payments.bookedCents}) filter (where ${schema.payments.kind} = 'card' and ${schema.payments.status} = 'held'), 0)::int`,
            memberTime: sql<boolean>`coalesce(bool_or(${schema.payments.kind} = 'member_call'), false)`,
            memberTimeBack: sql<boolean>`coalesce(bool_or(${schema.payments.kind} = 'member_call' and ${schema.payments.refundedCents} > 0), false)`,
          })
          .from(schema.payments)
          .where(inArray(schema.payments.callId, rows.map((call) => call.id)))
          .groupBy(schema.payments.callId)
      : [];
    const moneyOf = new Map(money.map((row) => [row.callId, row]));
    const names = await namesOf(rows.map((call) => (call.hostId === id ? call.customerId : call.hostId)));
    return {
      total: counted?.total ?? 0,
      rows: rows.map((call) => {
        const role = call.hostId === id ? "host" : "customer";
        const otherId = role === "host" ? call.customerId : call.hostId;
        const paid = moneyOf.get(call.id);
        return {
          id: call.id,
          startsAt: call.startsAt,
          minutes: Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / 60_000),
          state: call.cancelledAt ? "cancelled" : callIsOver(call, opts.now) ? "ended" : "booked",
          currency: call.currency,
          chargedCents: paid?.charged ?? 0,
          refundedCents: paid?.refunded ?? 0,
          heldCents: paid?.held ?? 0,
          memberTime: paid?.memberTime ?? false,
          memberTimeBack: paid?.memberTimeBack ?? false,
          role,
          otherId,
          otherName: names.get(otherId) ?? "?",
        };
      }),
    };
  };

  const requests = async (): Promise<Listed<RequestRow>> => {
    // A request that became a call is in the list of calls.
    const where = and(or(eq(schema.bookings.hostId, id), eq(schema.bookings.customerId, id)), isNull(schema.bookings.callId));
    const part = cut("requests");
    if (!part) return none;
    const [[counted], rows] = await Promise.all([
      db.select({ total: count() }).from(schema.bookings).where(where),
      db.select().from(schema.bookings).where(where).orderBy(desc(schema.bookings.createdAt), desc(schema.bookings.id)).limit(part.limit).offset(part.offset),
    ]);
    const names = await namesOf(rows.map((booking) => (booking.hostId === id ? booking.customerId : booking.hostId)));
    return {
      total: counted?.total ?? 0,
      rows: rows.map((booking) => {
        const role = booking.hostId === id ? "host" : "customer";
        const otherId = role === "host" ? booking.customerId : booking.hostId;
        return { id: booking.id, startsAt: booking.startsAt, totalCents: booking.totalCents, payAfter: booking.payAfter, pricePer15Cents: booking.pricePer15Cents, currency: booking.currency, stage: booking.stage, role, otherId, otherName: names.get(otherId) ?? "?" };
      }),
    };
  };

  const memberships = async (): Promise<Listed<MembershipRow>> => {
    const where = or(eq(schema.memberships.hostId, id), eq(schema.memberships.customerId, id));
    const part = cut("memberships");
    if (!part) return none;
    const [[counted], rows] = await Promise.all([
      db.select({ total: count() }).from(schema.memberships).where(where),
      db.select().from(schema.memberships).where(where).orderBy(desc(schema.memberships.updatedAt), desc(schema.memberships.id)).limit(part.limit).offset(part.offset),
    ]);
    const names = await namesOf(rows.map((membership) => (membership.hostId === id ? membership.customerId : membership.hostId)));
    return {
      total: counted?.total ?? 0,
      rows: rows.map((membership) => {
        const role = membership.hostId === id ? "host" : "customer";
        const otherId = role === "host" ? membership.customerId : membership.hostId;
        return { id: membership.id, status: membership.status, role, otherId, otherName: names.get(otherId) ?? "?" };
      }),
    };
  };

  const support = async (): Promise<Listed<SupportRow>> => {
    const where = or(eq(schema.contributions.hostId, id), eq(schema.contributions.contributorId, id));
    const part = cut("support");
    if (!part) return none;
    const [[counted], rows] = await Promise.all([
      db.select({ total: count() }).from(schema.contributions).where(where),
      db.select().from(schema.contributions).where(where).orderBy(desc(schema.contributions.createdAt), desc(schema.contributions.id)).limit(part.limit).offset(part.offset),
    ]);
    const names = await namesOf(rows.map((one) => (one.hostId === id ? one.contributorId : one.hostId)));
    return {
      total: counted?.total ?? 0,
      rows: rows.map((one) => {
        const role = one.hostId === id ? "host" : "customer";
        const otherId = role === "host" ? one.contributorId : one.hostId;
        return { id: one.id, kind: one.kind, amountCents: one.amountCents, currency: one.currency, status: one.status, createdAt: one.createdAt, role, otherId, otherName: names.get(otherId) ?? "?" };
      }),
    };
  };

  const reports = async (): Promise<Listed<ReportRow>> => {
    const where = or(eq(schema.reports.reportedId, id), eq(schema.reports.reporterId, id));
    const part = cut("reports");
    if (!part) return none;
    const [[counted], rows] = await Promise.all([
      db.select({ total: count() }).from(schema.reports).where(where),
      db
        .select({ reference: schema.reports.reference, reportedId: schema.reports.reportedId, reason: schema.reports.reason, status: schema.reports.status, createdAt: schema.reports.createdAt })
        .from(schema.reports)
        .where(where)
        .orderBy(desc(schema.reports.createdAt), desc(schema.reports.reference))
        .limit(part.limit)
        .offset(part.offset),
    ]);
    return { total: counted?.total ?? 0, rows: rows.map((report) => ({ reference: report.reference, side: report.reportedId === id ? "about" : "by", reason: report.reason, status: report.status, createdAt: report.createdAt })) };
  };

  const emails = async (): Promise<Listed<EmailRow>> => {
    // By the address the account has now, as emails are written to it: one written to an address it had before is
    // not found. (An exact match, so the table's index on the address is used.)
    // Only since the account was made: an address can pass to a new account once an old one is deleted, and the old
    // account's last emails are not this person's.
    const where = and(eq(schema.emailOutbox.to, person.email), gte(schema.emailOutbox.createdAt, person.joinedAt));
    const part = cut("emails");
    if (!part) return none;
    const [[counted], rows] = await Promise.all([
      db.select({ total: count() }).from(schema.emailOutbox).where(where),
      db
        .select({ id: schema.emailOutbox.id, subject: schema.emailOutbox.subject, createdAt: schema.emailOutbox.createdAt, status: schema.emailOutbox.status, bounced: sql<boolean>`${schema.emailOutbox.bouncedAt} is not null`, lastError: schema.emailOutbox.lastError })
        .from(schema.emailOutbox)
        .where(where)
        .orderBy(desc(schema.emailOutbox.createdAt), desc(schema.emailOutbox.id))
        .limit(part.limit)
        .offset(part.offset),
    ]);
    return { total: counted?.total ?? 0, rows };
  };

  const history = async (): Promise<Listed<HistoryRow>> => {
    const staff = alias(schema.user, "staff");
    const where = eq(schema.adminActions.targetUserId, id);
    const part = cut("history");
    if (!part) return none;
    const [[counted], rows] = await Promise.all([
      db.select({ total: count() }).from(schema.adminActions).where(where),
      db
        .select({ id: schema.adminActions.id, createdAt: schema.adminActions.createdAt, adminName: staff.name, action: schema.adminActions.action, detail: schema.adminActions.detail })
        .from(schema.adminActions)
        .innerJoin(staff, eq(staff.id, schema.adminActions.adminId))
        .where(where)
        .orderBy(desc(schema.adminActions.createdAt), desc(schema.adminActions.id))
        .limit(part.limit)
        .offset(part.offset),
    ]);
    return { total: counted?.total ?? 0, rows };
  };

  const [c, r, m, s, p, e, h] = await Promise.all([calls(), requests(), memberships(), support(), reports(), emails(), history()]);
  return { calls: c, requests: r, memberships: m, support: s, reports: p, emails: e, history: h };
}

/**
 * A request, for staff to read (the request's own page is for its two people only). Without its two notes: what the
 * customer and the host wrote to each other is shown to staff only in a report one of the two made about the other,
 * where it is copied (the rule beside `bookings.note` in the schema). Null: no request has that id.
 */
export async function requestForStaff(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, id));
  if (!booking) return null;
  const names = await namesOf([booking.hostId, booking.customerId]);
  return {
    id: booking.id,
    hostId: booking.hostId,
    hostName: names.get(booking.hostId) ?? "?",
    customerId: booking.customerId,
    customerName: names.get(booking.customerId) ?? "?",
    startsAt: booking.startsAt,
    lengthMinutes: booking.lengthMinutes,
    totalCents: booking.totalCents,
    payAfter: booking.payAfter,
    pricePer15Cents: booking.pricePer15Cents,
    currency: booking.currency,
    memberMinutes: booking.memberMinutes,
    stage: booking.stage,
    requestedAt: booking.requestedAt,
    respondBy: booking.respondBy,
    endedAt: booking.endedAt,
    endedReason: booking.endedReason,
    callId: booking.callId,
  };
}
