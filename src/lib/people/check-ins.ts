/**
 * "Remind me to check in" (plans/158-check-in.md): a host's reminder about a customer. Maya picks "Next week" for
 * Sam; from that day on her home page says "Check in with Sam" until she presses "Done". One reminder for each
 * person, with no text of its own: her note about him is the text. Only she ever sees it. It is never in an email
 * and never handed to the customer, another host or the founder.
 *
 * Who may keep one about whom is the notepad's own check (contacts.ts): the person really asked her for a call, no
 * block either way, both accounts open. Setting asks it in the same step as the write; every read here asks it
 * again, so a reminder is hidden for exactly as long as her notepad about that person is, and she is never told why.
 *
 * Each setting has a number of its own, and "Done" and "Remove" name that number: a page she left open cannot take
 * away a reminder she has set afresh since.
 */
import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { type CheckIn, checkInDay, type CheckInWhen } from "@/lib/home/check-in";
import { haveAskedHost, holdForNote } from "./contacts";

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
    await tx.delete(checkIns).where(and(eq(checkIns.hostId, input.hostId), eq(checkIns.customerId, input.customerId)));
    const [made] = await tx.insert(checkIns).values({ hostId: input.hostId, customerId: input.customerId, dueDay: day, createdAt: input.now }).returning({ id: checkIns.id });
    return { id: made.id, day };
  });
}

/**
 * "Done" and "Remove": she takes one of her reminders away, by its number. Only her own: another host's is not
 * found. True when one was removed; false when it was gone already, or set afresh since (it has a new number).
 */
export async function removeCheckIn(input: { hostId: string; id: string }): Promise<boolean> {
  if (!IS_ID.test(input.id)) return false;
  return (await db.delete(checkIns).where(and(eq(checkIns.id, input.id), eq(checkIns.hostId, input.hostId))).returning({ id: checkIns.id })).length > 0;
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
