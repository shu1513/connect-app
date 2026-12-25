/**
 * A host's notes with a date, for the phone app (plans/69-home-page-in-order.md, part 6): the small form beside her
 * notepad, and its two steps, on the very functions the website's form calls (src/lib/people/dated-notes.ts). Who
 * may keep a note about whom, the day, the length and the limit are all decided there; a refusal is that function's
 * own sentence, with "Nothing was saved." after it.
 *
 * Everything here is said in the asker's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3s:
 * the areas "dated-notes" and "dated-note-refusals", src/lib/people/dated-note-words.ts).
 */
import "server-only";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { NoteError } from "@/lib/people/contacts";
import { removeDatedNote, writeDatedNote } from "@/lib/people/dated-notes";
import { dayWords } from "@/lib/people/note-rules";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { answer, refuse } from "./gate";
import type { AppDatedNoteDone, AppDatedNotes } from "./types";

/**
 * The small form beside the notepad about one person: its words, and her notes about them that are not yet past.
 * (How long a note may be is not sent: the app sets no limit of its own, and a note that is too long is refused here.)
 * "Day" and "Remove" are said from the areas that first wrote them ("hours" and "cards"). A note's day is drawn
 * alone, so it is written the asker's way at once.
 *
 * plans/171, part 3: the list of people (piece 3t, ./people.ts) hands no language yet, so the form it sends is
 * English until that piece hands its own.
 */
export function datedNotesPart(name: string, notes: Array<{ id: string; day: string; text: string }>, language: Language = ENGLISH): AppDatedNotes {
  const said = words(language, "dated-notes");
  return {
    title: said.title,
    hint: said.hint,
    day: words(language, "hours").day,
    text: say(said.text, { name }, language),
    add: said.add,
    remove: words(language, "cards").remove,
    list: notes.map((note) => ({ id: note.id, day: note.day, dayWords: dayWords(note.day, language), text: note.text })),
  };
}

const partsOf = (sent: unknown) => (sent !== null && typeof sent === "object" ? sent : {}) as { day?: unknown; text?: unknown; id?: unknown };
const done = (said: string) => answer({ said } satisfies AppDatedNoteDone);

/** The step "dated-note" { day, text }: she writes a note about this customer. A paused host can, as she can write her notepad. */
export async function writeDatedNoteFor(hostId: string, customerId: string, sent: unknown, language: Language): Promise<Response> {
  const { day, text } = partsOf(sent);
  const said = words(language, "dated-notes");
  try {
    // (What is no text is read as nothing typed: the function then says what is missing, as it does for the website's form.)
    await writeDatedNote({ hostId, customerId, day: typeof day === "string" ? day : "", text: typeof text === "string" ? text : "", now: new Date() });
    return done(said.saved);
  } catch (error) {
    // The refusal in her language, then "Nothing was saved.": one sentence of the area, with the refusal in its blank.
    if (error instanceof NoteError) return refuse("not_valid", say(said.notSaved, { refusal: refusalSaid(error, language) }, language), undefined, language);
    // Never the error itself: a database error carries the statement's values, which here are the note that was typed.
    console.error(`[contacts] could not save a dated note from the app (${error instanceof Error ? error.name : "unknown error"})`);
    return refuse("not_valid", said.wrong, undefined, language);
  }
}

/** The step "dated-note-remove" { id }: she removes one of her notes, if it is about the person this address names (`about`). */
export async function removeDatedNoteFor(hostId: string, sent: unknown, about: (customerId: string) => boolean, language: Language): Promise<Response> {
  const { id } = partsOf(sent);
  const said = words(language, "dated-notes");
  try {
    const removed = await removeDatedNote({ hostId, id: typeof id === "string" ? id : "", about });
    return removed ? done(said.removed) : refuse("not_valid", said.gone, undefined, language);
  } catch (error) {
    console.error(`[contacts] could not remove a dated note from the app (${error instanceof Error ? error.name : "unknown error"})`);
    return refuse("not_valid", said.wrong, undefined, language);
  }
}
