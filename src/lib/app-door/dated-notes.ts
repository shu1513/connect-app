/**
 * A host's notes with a date, for the phone app (plans/69-home-page-in-order.md, part 6): the small form beside her
 * notepad, and its two steps, on the very functions the website's form calls (src/lib/people/dated-notes.ts). Who
 * may keep a note about whom, the day, the length and the limit are all decided there; a refusal is that function's
 * own sentence, with the website's "Nothing was saved." after it.
 */
import "server-only";
import { NoteError } from "@/lib/people/contacts";
import { removeDatedNote, writeDatedNote } from "@/lib/people/dated-notes";
import { DATED_NOTE_WORDS, dayWords } from "@/lib/people/note-rules";
import { answer, refuse } from "./gate";
import type { AppDatedNoteDone, AppDatedNotes } from "./types";

/**
 * The small form beside the notepad about one person: its words, and her notes about them that are not yet past.
 * (How long a note may be is not sent: the app sets no limit of its own, and a note that is too long is refused here.)
 */
export function datedNotesPart(name: string, notes: Array<{ id: string; day: string; text: string }>): AppDatedNotes {
  return {
    title: DATED_NOTE_WORDS.title,
    hint: DATED_NOTE_WORDS.hint,
    day: DATED_NOTE_WORDS.day,
    text: DATED_NOTE_WORDS.text(name),
    add: DATED_NOTE_WORDS.add,
    remove: DATED_NOTE_WORDS.remove,
    list: notes.map((note) => ({ id: note.id, day: note.day, dayWords: dayWords(note.day), text: note.text })),
  };
}

const partsOf = (sent: unknown) => (sent !== null && typeof sent === "object" ? sent : {}) as { day?: unknown; text?: unknown; id?: unknown };
const done = (said: string) => answer({ said } satisfies AppDatedNoteDone);

/** The step "dated-note" { day, text }: she writes a note about this customer. A paused host can, as she can write her notepad. */
export async function writeDatedNoteFor(hostId: string, customerId: string, sent: unknown): Promise<Response> {
  const { day, text } = partsOf(sent);
  try {
    // (What is no text is read as nothing typed: the function then says what is missing, as it does for the website's form.)
    await writeDatedNote({ hostId, customerId, day: typeof day === "string" ? day : "", text: typeof text === "string" ? text : "", now: new Date() });
    return done(DATED_NOTE_WORDS.saved);
  } catch (error) {
    if (error instanceof NoteError) return refuse("not_valid", `${error.message} ${DATED_NOTE_WORDS.notSaved}`);
    // Never the error itself: a database error carries the statement's values, which here are the note that was typed.
    console.error(`[contacts] could not save a dated note from the app (${error instanceof Error ? error.name : "unknown error"})`);
    return refuse("not_valid", DATED_NOTE_WORDS.wrong);
  }
}

/** The step "dated-note-remove" { id }: she removes one of her notes, if it is about the person this address names (`about`). */
export async function removeDatedNoteFor(hostId: string, sent: unknown, about: (customerId: string) => boolean): Promise<Response> {
  const { id } = partsOf(sent);
  try {
    const removed = await removeDatedNote({ hostId, id: typeof id === "string" ? id : "", about });
    return removed ? done(DATED_NOTE_WORDS.removed) : refuse("not_valid", DATED_NOTE_WORDS.gone);
  } catch (error) {
    console.error(`[contacts] could not remove a dated note from the app (${error instanceof Error ? error.name : "unknown error"})`);
    return refuse("not_valid", DATED_NOTE_WORDS.wrong);
  }
}
