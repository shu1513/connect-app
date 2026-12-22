/**
 * "Remind me to check in" (plans/158-check-in.md): a host's reminder about a customer. Maya picks "Next week" for
 * Sam; from that day on her home page says "Check in with Sam" until she presses "Done". One reminder for each
 * person, with no text of its own: her note about him is the text. Only she ever sees it. It is never in an email
 * and never handed to the customer, another host or the founder.
 *
 * Who may keep one about whom is the notepad's own check (contacts.ts): the person really asked her for a call, no
 * block either way, both accounts open. Setting asks it in the same step as the write, and asks besides that he
 * was her customer in a call that happened: the people with a box on her "People you have talked to", where the
 * reminder leads. Every read here asks the notepad's check again, so a reminder is hidden for exactly as long as
 * her notepad about that person is, and she is never told why. It is kept meanwhile: while it is hidden, a page
 * she left open cannot take it away either.
 *
 * Each setting has a number of its own, and "Done" and "Remove" name that number: a page she left open cannot take
 * away a reminder she has set afresh since.
 */
import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { CHECK_IN_WORDS, type CheckIn, checkInDay, checkInToday, type CheckInWhen } from "@/lib/home/check-in";
import { haveAskedHost, holdForNote, NoteError, wasCustomerOf } from "./contacts";

const checkIns = schema.checkIns;
const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * She sets a reminder about this person, in place of the one she had about them. `today` is the day where she is.
 * Refused with a NoteError (contacts.ts) for someone she may keep no note about.
 */
export async function setCheckIn(input: { hostId: string; customerId: string; when: CheckInWhen; today: string; now: Date }): Promise<CheckIn> {
  const day = checkInDay(input.when, input.today);
  return db.transaction(async (tx) => {
    // The notepad's own check, held until the reminder is written. It takes her calendar's lock, so two settings of
    // hers at one moment are written one after the other, and one row is left.
    await holdForNote(tx, input.hostId, input.customerId);
    if (!(await wasCustomerOf(input.hostId, input.customerId, input.now, tx))) throw new NoteError(CHECK_IN_WORDS.notAllowed);
    await tx.delete(checkIns).where(and(eq(checkIns.hostId, input.hostId), eq(checkIns.customerId, input.customerId)));
    const [made] = await tx.insert(checkIns).values({ hostId: input.hostId, customerId: input.customerId, dueDay: day, createdAt: input.now }).returning({ id: checkIns.id });
    return { id: made.id, day };
  });
}

/**
 * "Done" and "Remove": she takes one of her reminders away, by its number. Only her own: another host's is not
 * found. And only while she may keep a note about that person, by the notepad's own check, in the same step as the
 * removal: a reminder that is hidden from her (a block, a closed account) is "not there" for a page she left open,
 * and is still there when the block is gone. True when one was removed; false when it was gone already, hidden, or
 * set afresh since (it has a new number).
 */
export async function removeCheckIn(input: { hostId: string; id: string }): Promise<boolean> {
  if (!IS_ID.test(input.id)) return false;
  const hers = and(eq(checkIns.id, input.id), eq(checkIns.hostId, input.hostId));
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ customerId: checkIns.customerId }).from(checkIns).where(hers);
    if (!row) return false;
    try {
      await holdForNote(tx, input.hostId, row.customerId);
    } catch (error) {
      if (error instanceof NoteError) return false;
      throw error;
    }
    return (await tx.delete(checkIns).where(hers).returning({ id: checkIns.id })).length > 0;
  });
}

/** For "People you have talked to": her reminder about each of these people, for the ones she has one about and may read it. */
export async function checkInsAbout(hostId: string, customerIds: string[]): Promise<Map<string, CheckIn>> {
  const ids = [...new Set(customerIds)];
  const about = new Map<string, CheckIn>();
  if (ids.length === 0) return about;
  const rows = await db.select({ id: checkIns.id, customerId: checkIns.customerId, day: checkIns.dueDay }).from(checkIns).where(and(eq(checkIns.hostId, hostId), inArray(checkIns.customerId, ids)));
  if (rows.length === 0) return about;
  const allowed = await haveAskedHost(
    hostId,
    rows.map((row) => row.customerId),
  );
  for (const row of rows) if (allowed.has(row.customerId)) about.set(row.customerId, { id: row.id, day: row.day });
  return about;
}

/** A reminder whose day has come, as her home page is handed it. */
export type DueCheckIn = CheckIn & { customerId: string; name: string };

/**
 * For her home page: her reminders whose day has come (`today` is the day where she is), the oldest day first. One
 * short question for someone with none, which is nearly everyone.
 */
export async function dueCheckIns(hostId: string, today: string): Promise<DueCheckIn[]> {
  const rows = await db
    .select({ id: checkIns.id, customerId: checkIns.customerId, day: checkIns.dueDay })
    .from(checkIns)
    .where(and(eq(checkIns.hostId, hostId), lte(checkIns.dueDay, today)))
    .orderBy(asc(checkIns.dueDay), asc(checkIns.createdAt));
  if (rows.length === 0) return [];
  const allowed = await haveAskedHost(
    hostId,
    rows.map((row) => row.customerId),
  );
  const shown = rows.filter((row) => allowed.has(row.customerId));
  if (shown.length === 0) return [];
  // A customer is known to her host by their own name, as beside their calls.
  const people = await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, shown.map((row) => row.customerId)));
  const nameOf = new Map(people.map((person) => [person.id, person.name]));
  return shown.map((row) => ({ id: row.id, day: row.day, customerId: row.customerId, name: nameOf.get(row.customerId) ?? "Unknown" }));
}

/**
 * For this reminder's phone notification (part 2), before it is sent and when it is touched: whom the reminder is
 * about, while it is still hers, its day has come where she is, and she may read it. Null otherwise: she pressed
 * "Done", set it afresh (a new number), or it is hidden.
 */
export async function dueCheckInAbout(hostId: string, id: string, now: Date): Promise<string | null> {
  if (!IS_ID.test(id)) return null;
  const [row] = await db
    .select({ customerId: checkIns.customerId, day: checkIns.dueDay, timeZone: schema.user.timeZone })
    .from(checkIns)
    .innerJoin(schema.user, eq(schema.user.id, checkIns.hostId))
    .where(and(eq(checkIns.id, id), eq(checkIns.hostId, hostId)));
  if (!row || row.day > checkInToday(row.timeZone, now)) return null;
  return (await haveAskedHost(hostId, [row.customerId])).has(row.customerId) ? row.customerId : null;
}
