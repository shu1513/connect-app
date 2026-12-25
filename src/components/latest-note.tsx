"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { notesWithSaid } from "@/lib/home/person-words";
import type { LatestNote as Latest } from "@/lib/home/we-talked";
import { personPage } from "@/lib/home/we-talked";
import { noteShown } from "@/lib/people/note-rules";
import { useNotesSaid } from "./notes-said";
import { usePageLanguage } from "./page-language";
import { CallDay } from "./we-talked";

/**
 * Her latest note about a customer, open, where she looks at one call of theirs on her own press: the box a press
 * on her calendar opens, and the call's own page while she waits (plans/164-we-talked.md, rules 6, 6a and 8). It
 * is the note of their newest call that has one, under that call's day; when no call has one, her lasting note.
 * To read only: she writes on the page about the person. (Its own dark text on its own light paper: the call's page is dark.)
 *
 * At most four lines; "Show more" opens the rest, and is drawn only when there is more.
 *
 * In the page's language (plans/171, piece 3t): its heading and "Show more" as the frame around all pages said them
 * (./notes-said.tsx), and a date line inside the note the reader's way, since the note is only shown here.
 */
export function LatestNote({ name, note }: { name: string; note: Latest }) {
  const said = useNotesSaid();
  const language = usePageLanguage();
  const title = notesWithSaid(said.person, name, language);
  const [all, setAll] = useState(false);
  const [more, setMore] = useState(false);
  const lines = useRef<HTMLParagraphElement>(null);
  // Whether four lines hold it is known only once it is drawn at its real width (the box may open later, or get narrower).
  useEffect(() => {
    const el = lines.current;
    if (!el || all || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => setMore(el.scrollHeight > el.clientHeight + 1));
    watch.observe(el);
    return () => watch.disconnect();
  }, [all, note.text]);
  return (
    <section className="mt-2 rounded-[14px] bg-[#fff7ed] px-4 py-3 text-sm text-[#1c1917]" aria-label={title} data-host-note="latest">
      {/* Not a heading: this sits inside list items and under headings of different levels. The section is named above. */}
      <p className="font-semibold">{title}</p>
      {note.callAt && (
        <p className="mt-1 text-xs opacity-70">
          <CallDay iso={note.callAt} />
        </p>
      )}
      <p ref={lines} dir="auto" className={`mt-1 break-words whitespace-pre-wrap ${all ? "" : "line-clamp-4"}`}>
        {noteShown(note.text, language)}
      </p>
      {more && !all && (
        <button type="button" className="mt-1 underline underline-offset-2" style={{ minHeight: 0 }} onClick={() => setAll(true)} data-note-more>
          {said.notes.showMore}
        </button>
      )}
    </section>
  );
}

/** Where she has written nothing about them yet: "Add a note…", which leads to the page about the person (rule 8). */
export function AddNote({ personId, newTab = false }: { personId: string; newTab?: boolean }) {
  const said = useNotesSaid();
  return (
    <p>
      <Link href={personPage(personId)} target={newTab ? "_blank" : undefined} className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70" data-add-note={personId}>
        {said.notes.add}
      </Link>
    </p>
  );
}
