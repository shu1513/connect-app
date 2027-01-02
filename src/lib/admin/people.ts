/**
 * Finding people for staff (plans/178-admin-for-a-support-team.md, part 1): the search box on every admin page, and
 * the list of everybody on "People". A person is one short line here; everything about them is on their
 * own page (person.ts). Nothing here checks who asks: the pages and actions that call it do (`requireAdmin`).
 */
import { and, asc, count, eq, ilike, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { containsPattern, PEOPLE_PER_PAGE, SEARCH_SHOWN, type Asked, type PeopleShow } from "./search-rules";

/** One person, as one line of a list. */
export type PersonLine = {
  id: string;
  name: string;
  email: string;
  /** A host's handle, whatever state her page is in. Null: this person has no host profile. */
  handle: string | null;
  paused: boolean;
  closed: boolean;
};

const line = {
  id: schema.user.id,
  name: schema.user.name,
  email: schema.user.email,
  handle: schema.hostProfiles.handle,
  pausedAt: schema.user.pausedAt,
  closedAt: schema.user.closedAt,
};

function asLine(row: { id: string; name: string; email: string; handle: string | null; pausedAt: Date | null; closedAt: Date | null }): PersonLine {
  return { id: row.id, name: row.name, email: row.email, handle: row.handle, paused: row.pausedAt !== null, closed: row.closedAt !== null };
}

/**
 * The people whose name, email address, handle, display name or account number holds every word that was typed
 * (capitals do not matter). With "@" in front, only handles are looked at. `more`: there were more than are shown.
 */
export async function searchPeople(asked: Extract<Asked, { kind: "people" }>): Promise<{ lines: PersonLine[]; more: boolean }> {
  const everyWord = asked.words.map((word) => {
    const pattern = containsPattern(word);
    if (asked.handleOnly) return ilike(schema.hostProfiles.handle, pattern);
    // What was typed arrives in one way of writing accented letters (search-rules.ts); a name may be kept in the
    // other, so the two names are compared in that same way. (Addresses and handles have no such letters.)
    return or(sql`normalize(${schema.user.name}, NFC) ilike ${pattern}`, sql`normalize(${schema.user.signupName}, NFC) ilike ${pattern}`, ilike(schema.user.email, pattern), ilike(schema.hostProfiles.handle, pattern), sql`normalize(${schema.hostProfiles.displayName}, NFC) ilike ${pattern}`, eq(schema.user.id, word));
  });
  const rows = await db
    .select(line)
    .from(schema.user)
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id))
    .where(and(...everyWord))
    .orderBy(asc(schema.user.name), asc(schema.user.id))
    .limit(SEARCH_SHOWN + 1);
  return { lines: rows.slice(0, SEARCH_SHOWN).map(asLine), more: rows.length > SEARCH_SHOWN };
}

/** One page of the list of everybody, by name, and how many there are in all under that choice. */
export async function peoplePage(show: PeopleShow, page: number): Promise<{ lines: PersonLine[]; total: number }> {
  const where: SQL | undefined = show === "hosts" ? isNotNull(schema.hostProfiles.userId) : show === "paused" ? isNotNull(schema.user.pausedAt) : show === "closed" ? isNotNull(schema.user.closedAt) : undefined;
  const from = () => db.select(line).from(schema.user).leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id));
  const [rows, [counted]] = await Promise.all([
    from()
      .where(where)
      .orderBy(asc(schema.user.name), asc(schema.user.id))
      .limit(PEOPLE_PER_PAGE)
      .offset((page - 1) * PEOPLE_PER_PAGE),
    db.select({ total: count() }).from(schema.user).leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id)).where(where),
  ]);
  return { lines: rows.map(asLine), total: counted?.total ?? 0 };
}

/**
 * Where an id that was typed leads: a call's record, a request's page for staff, or (a payment's id) the record of
 * its call. Null: nothing has that id.
 */
export async function whereIdLeads(id: string): Promise<string | null> {
  const [call] = await db.select({ id: schema.calls.id }).from(schema.calls).where(eq(schema.calls.id, id));
  if (call) return `/calls/${call.id}/results`;
  const [booking] = await db.select({ id: schema.bookings.id, callId: schema.bookings.callId }).from(schema.bookings).where(eq(schema.bookings.id, id));
  if (booking) return booking.callId ? `/calls/${booking.callId}/results` : `/admin/requests/${booking.id}`;
  const [payment] = await db.select({ callId: schema.payments.callId }).from(schema.payments).where(eq(schema.payments.id, id));
  if (payment?.callId) return `/calls/${payment.callId}/results`;
  return null;
}

/** Whether a report has this number. */
export async function reportExists(number: number): Promise<boolean> {
  const [report] = await db.select({ id: schema.reports.id }).from(schema.reports).where(eq(schema.reports.reference, number));
  return Boolean(report);
}
