/**
 * A host's dated notes about a customer (plans/69-home-page-in-order.md, decision 3 and choices K to N): "Sam has
 * an exam on 12 Dec, wish him luck". A note shows on her calendar on its day, and only she ever sees it. It is never
 * in an email, never a reminder, and never handed to the customer, another host or the founder.
 *
 * Who may keep one about whom is the notepad's own check (contacts.ts): the person really asked her for a call, no
 * block either way, the account open. Writing asks it in the same step as the write; every read here asks it again,
 * so a note is hidden for exactly as long as her notepad about that person is.
 */
import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { parseDay } from "@/lib/home/calendar";
import { haveAskedHost, holdForNote, NoteError } from "./contacts";
import { DATED_NOTE_REFUSALS } from "./dated-note-words";
import { DATED_NOTE, type DayNote, earliestToday, tidyNote } from "./note-rules";

const notes = schema.hostDatedNotes;

/** Of these notes of hers, the ones she may read right now. */
async function readable<T extends { customerId: string }>(hostId: string, rows: T[]): Promise<T[]> {
  const allowed = await haveAskedHost(
    hostId,
    rows.map((row) => row.customerId),
  );
  return rows.filter((row) => allowed.has(row.customerId));
}

/**
 * For her calendar: her notes of these days (both included), each with the customer's name. The earliest day first.
 * `customerId` is for the server only (the phone app's door turns it into a mark); the calendar is handed the rest.
 */
export async function datedNotesInDays(hostId: string, from: string, to: string): Promise<Array<DayNote & { customerId: string }>> {
  const rows = await db
    .select({ id: notes.id, customerId: notes.customerId, day: notes.day, text: notes.text })
    .from(notes)
    .where(and(eq(notes.hostId, hostId), gte(notes.day, from), lte(notes.day, to)))
    .orderBy(asc(notes.day), asc(notes.createdAt));
  const shown = await readable(hostId, rows);
  if (shown.length === 0) return [];
  // A customer is known to her host by their own name, as beside their calls.
  const people = await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, [...new Set(shown.map((note) => note.customerId))]));
  const nameOf = new Map(people.map((person) => [person.id, person.name]));
  return shown.map((note) => ({ id: note.id, day: note.day, name: nameOf.get(note.customerId) ?? "Unknown", text: note.text, customerId: note.customerId }));
}

/**
 * For the small form under the notepad: her notes about these people that are not yet past, the earliest day first.
 * Only the people there is such a note about are in the answer. (A note whose day is over stays on the calendar,
 * where it can be removed.)
 */
export async function comingDatedNotes(hostId: string, customerIds: string[], now: Date): Promise<Map<string, Array<{ id: string; day: string; text: string }>>> {
  const ids = [...new Set(customerIds)];
  const byCustomer = new Map<string, Array<{ id: string; day: string; text: string }>>();
  if (ids.length === 0) return byCustomer;
  const rows = await db
    .select({ id: notes.id, customerId: notes.customerId, day: notes.day, text: notes.text })
    .from(notes)
    .where(and(eq(notes.hostId, hostId), inArray(notes.customerId, ids), gte(notes.day, earliestToday(now))))
    .orderBy(asc(notes.day), asc(notes.createdAt));
  for (const note of await readable(hostId, rows)) byCustomer.set(note.customerId, [...(byCustomer.get(note.customerId) ?? []), { id: note.id, day: note.day, text: note.text }]);
  return byCustomer;
}

/**
 * She writes a dated note. Refused with a sentence she can read (NoteError): a day that is not one or is past, no
 * text or too much, someone she may keep no note about, or 50 notes that are not yet past already. Each refusal
 * knows its sentence (the area "dated-note-refusals"), so whoever catches it says it in her language.
 */
export async function writeDatedNote(input: { hostId: string; customerId: string; day: string; text: string; now: Date }): Promise<void> {
  const day = parseDay(input.day);
  const text = tidyNote(input.text);
  const today = earliestToday(input.now);
  if (!day) throw new NoteError(DATED_NOTE_REFUSALS.noDay);
  if (day < today) throw new NoteError(DATED_NOTE_REFUSALS.past);
  if (text === "") throw new NoteError(DATED_NOTE_REFUSALS.empty);
  if (text.length > DATED_NOTE.max) throw new NoteError(DATED_NOTE_REFUSALS.tooLong, { max: DATED_NOTE.max });
  await db.transaction(async (tx) => {
    // The notepad's own check, held until the note is written. It takes her calendar's lock, so two notes of hers
    // written at one moment are counted one after the other.
    await holdForNote(tx, input.hostId, input.customerId);
    const [{ kept }] = await tx
      .select({ kept: sql<number>`count(*)::int` })
      .from(notes)
      .where(and(eq(notes.hostId, input.hostId), gte(notes.day, today)));
    if (kept >= DATED_NOTE.most) throw new NoteError(DATED_NOTE_REFUSALS.tooMany, { most: DATED_NOTE.most });
    await tx.insert(notes).values({ hostId: input.hostId, customerId: input.customerId, day, text, createdAt: input.now });
  });
}

/**
 * She removes one of her notes. Only her own: another host's note is not found by its id. And only while she may
 * keep a note about that person, by the notepad's own check, in the same step as the removal: a note that is hidden
 * from her (a block, a closed account) is "not there" for a page she left open, and is still there when the block
 * is gone. True when one was removed.
 *
 * `about`: the phone app names the person a note is about (by a call of theirs, or by their mark). A note about
 * anyone else is "not there" for that address.
 */
export async function removeDatedNote(input: { hostId: string; id: string; about?: (customerId: string) => boolean }): Promise<boolean> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.id)) return false;
  const hers = and(eq(notes.id, input.id), eq(notes.hostId, input.hostId));
  return db.transaction(async (tx) => {
    const [note] = await tx.select({ customerId: notes.customerId }).from(notes).where(hers);
    if (!note || (input.about && !input.about(note.customerId))) return false;
    try {
      await holdForNote(tx, input.hostId, note.customerId);
    } catch (error) {
      if (error instanceof NoteError) return false;
      throw error;
    }
    return (await tx.delete(notes).where(hers).returning({ id: notes.id })).length > 0;
  });
}

/** Whether she has any dated note at all, on whatever day. Her calendar is then drawn, so its arrows lead her to it. */
export async function hasDatedNotes(hostId: string): Promise<boolean> {
  return (await db.select({ id: notes.id }).from(notes).where(eq(notes.hostId, hostId)).limit(1)).length > 0;
}
