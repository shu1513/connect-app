import { addDatedNoteAction, removeDatedNoteAction } from "@/app/contacts/actions";
import { DATED_NOTE_WORDS, dayWords } from "@/lib/people/note-rules";

/**
 * A host's notes with a date about one customer (plans/69-home-page-in-order.md, decision 3), under her notepad:
 * the ones that are not yet past, each with "Remove", and a small form for a new one. There is no editing: remove
 * and write again. Only the host ever sees them; whether she may keep one is decided on the server
 * (writeDatedNote), and a page draws this only for a host it has already asked about.
 *
 * `back` is the page the two forms return to, with a line that says what happened. `max` is handed in by the page.
 */
export function DatedNotes({ customerId, name, notes, back, max }: { customerId: string; name: string; notes: Array<{ id: string; day: string; text: string }>; back: string; max: number }) {
  const button = "rounded border border-neutral-500 px-3 py-1.5";
  const box = "mt-1 block w-full rounded border border-neutral-400 bg-transparent px-3 py-2";
  return (
    <div className="mt-4 text-sm" data-dated-notes={customerId}>
      <p className="text-base font-semibold">{DATED_NOTE_WORDS.title}</p>
      <p className="opacity-70">{DATED_NOTE_WORDS.hint}</p>
      {notes.length > 0 && (
        <ul className="mt-2">
          {notes.map((note) => (
            <li key={note.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-neutral-300 py-2 first:border-t-0" data-dated-note={note.id}>
              <p className="min-w-0 flex-1 whitespace-pre-wrap">
                <strong>{dayWords(note.day)}:</strong> {note.text}
              </p>
              <form action={removeDatedNoteAction}>
                <input type="hidden" name="id" value={note.id} />
                <input type="hidden" name="back" value={back} />
                <button type="submit" className={button} aria-label={`Remove the note for ${dayWords(note.day)}`}>
                  {DATED_NOTE_WORDS.remove}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form action={addDatedNoteAction} className="mt-2">
        <input type="hidden" name="customerId" value={customerId} />
        <input type="hidden" name="back" value={back} />
        <label className="block">
          {DATED_NOTE_WORDS.day}
          <input type="date" name="day" required className={`${box} sm:w-auto`} />
        </label>
        <label className="mt-2 block">
          {DATED_NOTE_WORDS.text(name)}
          <input type="text" name="text" required maxLength={max} className={box} />
        </label>
        <button type="submit" className={`${button} mt-2`}>
          {DATED_NOTE_WORDS.add}
        </button>
      </form>
    </div>
  );
}
