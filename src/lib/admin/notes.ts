import "server-only";
import { count, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Refusal } from "@/lib/home/refusal";
import { OWN_REFUSAL } from "./levels";
import { isNoteNumber, NOTES_READ, noteText } from "./notes-rules";

/**
 * Staff's notes about a person (plans/178-admin-for-a-support-team.md, part 4). A note is only ever added. Both
 * levels read and write them. Nobody reads or writes the notes about their own account: "the person never sees
 * them" holds for a member of staff too.
 */
export class NoteError<T extends string = string> extends Refusal<T> {}

export const NOTE_FORM_OLD = "That form is out of date. Reload the page and write the note again. Nothing was added.";
export const NOTE_AFTER_REMOVAL = "This person deleted their account and their details were removed. Nothing was added.";

export type NoteRow = { id: string; text: string; createdAt: Date; adminName: string };

/** The notes about a person, newest first (the newest `NOTES_READ` of them), and how many there are in all. */
export async function notesOf(userId: string): Promise<{ total: number; rows: NoteRow[] }> {
  const about = eq(schema.adminNotes.userId, userId);
  const [[counted], rows] = await Promise.all([
    db.select({ total: count() }).from(schema.adminNotes).where(about),
    db
      .select({ id: schema.adminNotes.id, text: schema.adminNotes.text, createdAt: schema.adminNotes.createdAt, adminName: schema.user.name })
      .from(schema.adminNotes)
      .innerJoin(schema.user, eq(schema.user.id, schema.adminNotes.adminId))
      .where(about)
      .orderBy(desc(schema.adminNotes.createdAt), desc(schema.adminNotes.id))
      .limit(NOTES_READ),
  ]);
  return { total: counted?.total ?? 0, rows };
}

/**
 * Adds a note. `id` is the number the form was drawn with: the same press sent twice writes one note.
 */
export async function addNote(input: { id: string; adminId: string; userId: string; typed: string }): Promise<void> {
  if (input.adminId === input.userId) throw new NoteError(OWN_REFUSAL);
  const note = noteText(input.typed);
  if ("problem" in note) throw new NoteError(note.problem);
  if (!isNoteNumber(input.id)) throw new NoteError(NOTE_FORM_OLD);
  await db.transaction(async (tx) => {
    // The person's row is held while the note is written. The step that removes a deleted person's details
    // (profiles/wiping.ts) removes the notes about them with that row held too: so a note is written either before
    // that step, which removes it, or after it, where it is refused. None is left behind about a person whose
    // details are gone (the automatic security check's point).
    const [person] = await tx.select({ id: schema.user.id, wipeFinishedAt: schema.user.wipeFinishedAt }).from(schema.user).where(eq(schema.user.id, input.userId)).for("share");
    if (!person) throw new NoteError("That account is not there. Nothing was added.");
    if (person.wipeFinishedAt) throw new NoteError(NOTE_AFTER_REMOVAL);
    const added = await tx.insert(schema.adminNotes).values({ id: input.id, userId: person.id, adminId: input.adminId, text: note.text }).onConflictDoNothing().returning({ id: schema.adminNotes.id });
    if (added.length > 0) return;
    // The form's number is taken. The same note sent again is fine. Anything else is an old copy of the form (the
    // browser's "Back") with another text in it: that note is not kept, and the page must say so (Astra's point).
    const [there] = await tx.select({ userId: schema.adminNotes.userId, adminId: schema.adminNotes.adminId, text: schema.adminNotes.text }).from(schema.adminNotes).where(eq(schema.adminNotes.id, input.id));
    if (!there || there.userId !== person.id || there.adminId !== input.adminId || there.text !== note.text) throw new NoteError(NOTE_FORM_OLD);
  });
}
