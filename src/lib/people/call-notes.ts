/**
 * A host's note for each call she hosted (plans/164-we-talked.md, rules 8 and 10 to 15): what the two talked
 * about that time. Only she ever reads it: never the customer, another host or the founder, and it is in no email.
 * Her lasting note about the person (contacts.ts) stays as it is, beside these.
 *
 * Who may keep one is the rule of her lasting note (the person really asked her for a call, no block either way,
 * both accounts open), and on top of it the call itself is asked every time: she was its host, and it is a call
 * that has a note.
 */
import { and, desc, eq, inArray, isNotNull, isNull, lte, ne, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { isUuid } from "@/lib/booking/rules";
import type { LatestNote, NotesWith } from "@/lib/home/we-talked";
import { haveAskedHost, holdForNote, hostNoteAbout, joined, NOTE_MAX, NoteChangedError, NoteError } from "./contacts";
import { tidyNote } from "./note-rules";

const { calls, bookings } = schema;
const notes = schema.hostCallNotes;

/**
 * A call that has a note of its own (rule 12): both were in it and it has ended, also when one of them ended it
 * early with the red button. Not a cancelled call, and not a test call the founder set up. (The count "We talked 7
 * times" still waits for the booked end, as `talked` says: for the minutes between, the call is in her notes one
 * step before it is in the count.) For a query over calls joined with their bookings.
 */
const hasNote = (now: Date) =>
  and(ne(bookings.source, "admin"), isNull(calls.cancelledAt), or(lte(calls.endsAt, now), isNotNull(calls.safetyEndedAt)), joined(calls.hostId), joined(calls.customerId));

/**
 * Her notes about this person, for the page about them and for "Call results"; null when she may keep none.
 * Asked with the logged-in person as the host, and for one person at a time.
 */
export async function notesWith(hostId: string, customerId: string, now: Date): Promise<NotesWith | null> {
  const lasting = await hostNoteAbout(hostId, customerId);
  if (!lasting.allowed) return null;
  const rows = await db
    .select({ callId: calls.id, startsAt: calls.startsAt, hostId: calls.hostId, words: bookings.note, text: notes.text })
    .from(calls)
    .innerJoin(bookings, eq(bookings.callId, calls.id))
    .leftJoin(notes, and(eq(notes.callId, calls.id), eq(notes.hostId, hostId)))
    .where(and(or(and(eq(calls.hostId, hostId), eq(calls.customerId, customerId)), and(eq(calls.hostId, customerId), eq(calls.customerId, hostId))), hasNote(now)))
    .orderBy(desc(calls.startsAt));
  return {
    lasting: lasting.text,
    calls: rows.map((row) => {
      const hosted = row.hostId === hostId;
      return { callId: row.callId, startsAt: row.startsAt.toISOString(), hosted, words: hosted ? row.words.trim() || null : null, text: hosted ? row.text : null };
    }),
  };
}

/**
 * For each of these customers, her note of the newest call that has one, and when that call started (rule 8).
 * Readable for exactly as long as her lasting note about the person is.
 */
export async function newestCallNotes(hostId: string, customerIds: string[]): Promise<Map<string, { text: string; callAt: string }>> {
  const ids = [...new Set(customerIds)];
  if (ids.length === 0) return new Map();
  const rows = await db
    .selectDistinctOn([calls.customerId], { customerId: calls.customerId, text: notes.text, startsAt: calls.startsAt })
    .from(notes)
    .innerJoin(calls, eq(calls.id, notes.callId))
    .where(and(eq(notes.hostId, hostId), eq(calls.hostId, hostId), inArray(calls.customerId, ids)))
    .orderBy(calls.customerId, desc(calls.startsAt));
  const allowed = await haveAskedHost(
    hostId,
    rows.map((row) => row.customerId),
  );
  return new Map(rows.filter((row) => allowed.has(row.customerId)).map((row) => [row.customerId, { text: row.text, callAt: row.startsAt.toISOString() }]));
}

/** The note beside a coming call (rule 8): the newest call's note, else her lasting note, else none. */
export const latestOf = (newest: { text: string; callAt: string } | undefined, lasting: string | null | undefined): LatestNote | null => newest ?? (lasting ? { text: lasting, callAt: null } : null);

/**
 * Saves her note for one call, or takes it away when `text` is empty. As her lasting note is saved (saveHostNote):
 * `shown` is the note as the page that saves last knew it stored, and the save goes through only while that is
 * still so (rule 15). Whether she may keep it, and the writing of it, are one step.
 */
export async function saveCallNote(input: { hostId: string; callId: string; text: string; shown: string | null; now: Date }): Promise<string | null> {
  const text = tidyNote(input.text);
  const shown = tidyNote(input.shown ?? "") || null;
  if (text.length > NOTE_MAX) throw new NoteError(`A note can be up to ${NOTE_MAX.toLocaleString("en-US")} characters.`);
  const refused = new NoteError("You can keep a note only for a call you hosted, once it has ended.");
  if (!isUuid(input.callId)) throw refused;
  return db.transaction(async (tx) => {
    // The call itself, asked each time (rule 14): she was its host...
    const [call] = await tx.select({ customerId: calls.customerId }).from(calls).where(and(eq(calls.id, input.callId), eq(calls.hostId, input.hostId)));
    if (!call) throw refused;
    await holdForNote(tx, input.hostId, call.customerId);
    // ...and it is a call that has a note. Asked once the two calendars are held: a call that is being made longer
    // at this moment has either been made longer by now, or will find this note already written.
    const [over] = await tx
      .select({ id: calls.id })
      .from(calls)
      .innerJoin(bookings, eq(bookings.callId, calls.id))
      .where(and(eq(calls.id, input.callId), hasNote(input.now)));
    if (!over) throw refused;

    const its = and(eq(notes.hostId, input.hostId), eq(notes.callId, input.callId));
    const one = { hostId: notes.hostId };
    if (shown === null) {
      if (text === "") {
        // Nothing shown, nothing to save. A note that exists now was written elsewhere and is never deleted from here.
        const [there] = await tx.select(one).from(notes).where(its);
        if (there) throw new NoteChangedError();
        return null;
      }
      // A first note: only if there is still none.
      const written = await tx.insert(notes).values({ hostId: input.hostId, callId: input.callId, text, updatedAt: input.now }).onConflictDoNothing().returning(one);
      if (written.length === 0) throw new NoteChangedError();
      return text;
    }
    const unchanged = and(its, eq(notes.text, shown));
    const done = text === "" ? await tx.delete(notes).where(unchanged).returning(one) : await tx.update(notes).set({ text, updatedAt: input.now }).where(unchanged).returning(one);
    if (done.length === 0) throw new NoteChangedError();
    return text === "" ? null : text;
  });
}
