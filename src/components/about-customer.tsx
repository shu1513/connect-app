"use client";

import { notesWithSaid } from "@/lib/home/person-words";
import { noteShown } from "@/lib/people/note-rules";
import { useNotesSaid } from "./notes-said";
import { usePageLanguage } from "./page-language";
import { CallDay } from "./we-talked";

const lines = (text: string) => (
  // Reachable by keyboard, so it can be scrolled without a mouse.
  <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words" dir="auto" tabIndex={0}>
    {text}
  </p>
);

/**
 * A host's own note about a customer, to read: before a call, and next to a request (plans/32).
 * Drawn only when there is a note, and only for the host it belongs to; the page or list that
 * draws it has asked the shared check (hostNoteAbout, hostNotesAbout).
 *
 * The text keeps its line breaks and sits in a box of limited height that scrolls, so a long
 * note never pushes the buttons below it out of reach.
 *
 * It is headed "My notes with Anna" everywhere (the founder, 8 December 2026; the same words head the box she
 * writes it in, note-page.tsx, and the apps' boxes, waiting-words.ts). The line that stood under the heading,
 * "Your private notes. Only you can see them.", is gone: the founder had it removed with the new heading.
 *
 * `folded` is for lists (plans/38): the note is one line, "My notes with Anna", that opens with
 * a tap. A list is on show longer than the page of one call, and a host may be sharing her screen.
 * The browser keeps "open" itself, so a note she opened stays open while the page is refreshed;
 * whoever draws it gives it a key, so it closes again when it becomes a note about someone else.
 *
 * `callAt`: the text is her note of one call (plans/164-we-talked.md, rule 8), and that call's day stands over it.
 *
 * In the page's language (plans/171, piece 3t): the heading as the frame around all pages said it
 * (./notes-said.tsx), and a date line inside the note the reader's way, since the note is only shown here. So it
 * is a part that runs in the browser, wherever it is drawn.
 */
export function AboutCustomer({ name, text, folded = false, callAt = null }: { name: string; text: string; folded?: boolean; callAt?: string | null }) {
  const said = useNotesSaid();
  const language = usePageLanguage();
  const title = notesWithSaid(said.person, name, language);
  const body = (
    <>
      {callAt && (
        <p className="mt-2 text-xs opacity-70">
          <CallDay iso={callAt} />
        </p>
      )}
      {lines(noteShown(text, language))}
    </>
  );
  if (folded) {
    return (
      <details className="mt-2 rounded border border-neutral-400 px-3 text-sm" data-host-note="folded">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{title}</summary>
        <div className="pb-3">
          {body}
        </div>
      </details>
    );
  }
  return (
    <section className="mt-3 rounded border border-neutral-400 p-3 text-sm" aria-label={title} data-host-note>
      {/* Not a heading: this sits inside list items and under headings of different levels. The section is named above. */}
      <p className="font-semibold">{title}</p>
      {body}
    </section>
  );
}
