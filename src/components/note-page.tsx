"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { saveNoteNow, type NoteSaved } from "@/app/contacts/actions";
import { earlierCallsSaid, leftSaid } from "@/lib/home/notes-words";
import { notesWithSaid } from "@/lib/home/person-words";
import { CALL_NOTES_OPEN, type CallNote } from "@/lib/home/we-talked";
import { tidyNote } from "@/lib/people/note-rules";
import { useNotesSaid } from "./notes-said";
import { usePageLanguage } from "./page-language";
import { CallDay } from "./we-talked";

/** How long after the last key a change is saved. */
const WAIT_MS = 800;
/** From this many characters before the limit, the page says how much room is left. */
const SAY_ROOM_LEFT_FROM = 500;
/** The press that one notes page has already asked "Leave this page?" about: several pages stand on one screen, and she is asked once. */
let askedAbout: Event | null = null;

/**
 * A host's private notes about one customer, as one page (plans/139-a-persons-box-and-notes.md; the founder,
 * 16 December 2026: not "like filling in a job application", but "like the notes you see on Mac or iPhone"). No
 * boxes and no "Save": a change is saved a moment after she stops typing, and when she leaves the field. Only the
 * host ever sees it. Whether she may keep it is decided on the server (saveHostNote, saveCallNote); a page draws
 * this only for a host it has already asked about.
 *
 * One save at a time; a change made while one is under way is saved after it. A save goes through only if the
 * stored note is still the one this page last showed or saved, so two open pages never overwrite each other
 * silently; a refusal is said in the page, and what she typed stays.
 *
 * `hostId`: who the page was drawn for; the server saves for nobody else (rule 6). `max` is handed in by the page.
 *
 * `call`: the page is her note for that one call she hosted (plans/164-we-talked.md, rule 11), not her lasting
 * note about the person. Its day stands over it in place of "Notes", and under the day what the customer typed
 * when he asked for that call, in quotation marks. (The date line that the page after a call wrote into the
 * lasting note is no longer written: that call has its own note now. Rule 12.)
 *
 * `heading`: the small words over the page, where the day or "Notes" alone would not say what the page is (the page
 * after a call: "My notes on this call", and over her lasting note "My notes on Sam").
 *
 * `prompt`: the grey words in the page while it is empty, where they say more than "Add a note…" (the page after a
 * call: "Anything that helps my future calls with Sam"). They may take more than one line: the page is as tall
 * as they are.
 *
 * Its own words are in the page's language (plans/171, piece 3t), as the frame around all pages said them
 * (./notes-said.tsx). What she types, and a date line an older page wrote into it, stay the letters they are: what
 * stands in the box is what is saved.
 */
export function NotePage({ hostId, customerId, name, text, max, call, heading, prompt }: { hostId: string; customerId: string; name: string; text: string | null; max: number; call?: Pick<CallNote, "callId" | "startsAt" | "words">; heading?: string; prompt?: string }) {
  const said = useNotesSaid();
  const language = usePageLanguage();
  /** The sentences a save and a press read later, as they are now. */
  const wentWrong = said.signIn.wentWrong;
  const leave = said.notes.leave;
  const [value, setValue] = useState(text ?? "");
  const [status, setStatus] = useState<"" | "saving" | "saved">(text ? "saved" : "");
  const [problem, setProblem] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  /** The grey words of the empty page, and their copy that is only measured. */
  const greyWords = prompt ?? (call ? said.notes.add : said.notes.empty);
  const grey = useRef<HTMLDivElement>(null);
  /** What is in the page now, for a save that starts later. */
  const latest = useRef(value);
  /** The note as the server last said it is stored ("": none). */
  const stored = useRef(tidyNote(text ?? ""));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  /** After a refusal that saving again cannot mend: nothing more is sent from this page. */
  const stopped = useRef(false);
  /** "Add a note…" was pressed: the focus that follows puts the cursor at the end. */
  const toEnd = useRef(false);
  const callId = call?.callId;

  const show = (next: string) => {
    latest.current = next;
    setValue(next);
  };

  const save = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (saving.current || stopped.current) return;
    saving.current = true;
    // One save at a time: what she typed while one was under way is saved next, and "Saved" is said only once nothing waits.
    for (;;) {
      const next = tidyNote(latest.current);
      if (next === stored.current) {
        setStatus(next === "" ? "" : "saved");
        break;
      }
      setStatus("saving");
      let answer: NoteSaved;
      try {
        answer = await saveNoteNow({ hostId, customerId, ...(callId ? { callId } : {}), text: next, shown: stored.current === "" ? null : stored.current });
      } catch {
        answer = { ok: false, error: wentWrong, stop: false };
      }
      if (!answer.ok) {
        stopped.current = answer.stop;
        setProblem(answer.error);
        setStatus("");
        // A note among the "earlier calls" she has folded shut meanwhile: they open, so that she sees it.
        area.current?.closest("details")?.setAttribute("open", "");
        break;
      }
      stored.current = answer.stored ?? "";
      setProblem(null);
    }
    saving.current = false;
  }, [hostId, customerId, callId, wentWrong]);

  /** A change: saved a moment after the last key. */
  function typed(next: string) {
    show(next);
    if (stopped.current) return;
    if (timer.current) clearTimeout(timer.current);
    if (tidyNote(next) === stored.current) {
      timer.current = null;
      if (!saving.current) setStatus(stored.current === "" ? "" : "saved");
      return;
    }
    setStatus("saving");
    timer.current = setTimeout(() => void save(), WAIT_MS);
  }

  function entered() {
    setFocused(true);
    const el = area.current;
    const pressedAdd = toEnd.current;
    toEnd.current = false;
    if (!pressedAdd) return;
    if (latest.current.trim() !== "") {
      const spaced = `${latest.current.trimEnd()}\n\n`;
      if (spaced.length < max) show(spaced);
    }
    // After the browser has put the cursor where the tap was: to the end.
    requestAnimationFrame(() => el?.setSelectionRange(el.value.length, el.value.length));
  }

  function left() {
    setFocused(false);
    // Empty space at the end goes again. It is not a change to save.
    const next = latest.current.trimEnd();
    if (next !== latest.current) show(next);
    void save();
  }

  // The page is as tall as its text: no bar to scroll inside it. While it is empty it is as tall as its grey words,
  // which a browser does not count: they are measured on a copy that is not seen.
  const fit = useCallback(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, grey.current?.offsetHeight ?? 0)}px`;
  }, []);
  useLayoutEffect(fit, [fit, value, greyWords]);
  // And again when it gets narrower or wider (a turned phone, a resized window, a page unfolded), since its lines then break elsewhere.
  useEffect(() => {
    const el = area.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [fit]);

  useEffect(() => {
    // A change waits (also one a refusal left unsaved), or a save is under way (also one whose change she has undone
    // since: the server may still take it).
    const waiting = () => saving.current || tidyNote(latest.current) !== stored.current;
    // Leaving then asks first (rule 6): closing or reloading the page is the browser's own question...
    const ask = (event: BeforeUnloadEvent) => {
      if (waiting()) event.preventDefault();
    };
    // ...and a link inside Connect, "Sign out" (marked `data-leaves`) or "Message" (the form marked `data-write-to`,
    // which opens the conversation's page), is asked here, as on the hours grid. (Not the magnifying glass of the top
    // bar, marked `data-stays`: it opens its search box on this page.)
    const leaving = (event: MouseEvent) => {
      if (!waiting()) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]:not([data-stays]), [data-leaves], [data-write-to]") : null;
      if (!link || link.getAttribute("target") === "_blank" || event.defaultPrevented || askedAbout === event) return;
      // A link opened in a new tab or window leaves this page where it is.
      if (link.matches("a[href]") && (event.metaKey || event.ctrlKey || event.shiftKey)) return;
      askedAbout = event;
      if (!window.confirm(leave)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const hidden = () => {
      if (document.visibilityState === "hidden") void save();
    };
    window.addEventListener("beforeunload", ask);
    document.addEventListener("click", leaving, true);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("beforeunload", ask);
      document.removeEventListener("click", leaving, true);
      document.removeEventListener("visibilitychange", hidden);
      // Taken off the page (she went to another page of the site): what waits is sent at once.
      void save();
    };
  }, [save, leave]);

  const room = max - value.length;
  return (
    <div className="mt-3 rounded-[14px] bg-[#fff7ed] px-4 pt-2.5 pb-4 text-base focus-within:ring-2 focus-within:ring-[#fdba74]" data-note-page={customerId} data-call-note={callId}>
      <p className="flex justify-between text-xs opacity-70">
        <span className="min-w-0 break-words">{heading ?? (call ? <CallDay iso={call.startsAt} /> : said.notes.label)}</span>
        {/* Always on the page, filled when there is something to say: a screen reader announces a change inside it. */}
        <span role="status" data-note-status>
          {status === "saving" ? said.signIn.saving : status === "saved" ? said.notes.saved : ""}
        </span>
      </p>
      {call?.words && (
        // What the customer typed when he asked for this call (rule 13): his words, not hers, so in quotation marks and grey.
        <p className="mt-1 text-sm break-words whitespace-pre-line text-[#57534e]" data-call-words>
          <bdi>&ldquo;{call.words}&rdquo;</bdi>
        </p>
      )}
      <div className="relative mt-1.5">
        {/* The grey words once more, not seen and only measured, while the page is empty (see `fit`). */}
        {value === "" && (
          <div ref={grey} aria-hidden className="pointer-events-none invisible absolute inset-x-0 top-0 leading-relaxed break-words whitespace-pre-wrap">
            {greyWords}
          </div>
        )}
        {/* The grey words are read, not only seen: 65% of the text's colour is 5.3 to 1 on this background (45% was 2.9 to 1; Astra's read). */}
        <textarea
          ref={area}
          rows={1}
          maxLength={max}
          dir="auto"
          value={value}
          aria-label={heading ?? notesWithSaid(said.person, name, language)}
          placeholder={greyWords}
          onChange={(event) => typed(event.target.value)}
          onFocus={entered}
          onBlur={left}
          className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 leading-relaxed outline-none placeholder:text-[#1c1917]/65"
        />
      </div>
      {/* The sign that more can be written (rule: "how would someone know they can edit it?", the founder). Not while she is writing. */}
      {!focused && value.trim() !== "" && (
        <button
          type="button"
          className="mt-3 block w-full text-start text-[#1c1917]/65"
          style={{ minHeight: 0 }}
          onClick={() => {
            toEnd.current = true;
            area.current?.focus();
          }}
        >
          {said.notes.add}
        </button>
      )}
      {room <= SAY_ROOM_LEFT_FROM && <p className="mt-2 text-sm opacity-70">{leftSaid(said.notes, Math.max(0, room), language)}</p>}
      {problem && (
        <p role="alert" className="mt-2 rounded border border-red-600 p-3 text-sm">
          {problem} {said.notes.kept}
        </p>
      )}
    </div>
  );
}

/**
 * Under her lasting note: one entry for each call of the two, the newest first (plans/164-we-talked.md, rule 11).
 * A call she hosted is a notes page of its own; a call where she was the customer is its day only (rule 14). The
 * first `open` stand open, the rest behind "4 earlier calls".
 */
/**
 * Her lasting note on the page after a call: drawn only where she has written one (`always`: or where the call has
 * no note of its own). Once drawn it stays for as long as the page is open: a fresh reading of the page that finds
 * the note emptied somewhere else must not take away what she is typing, or the sentence about a refused save
 * (Astra, 24 December 2026).
 */
export function LastingNote({ always, ...page }: Parameters<typeof NotePage>[0] & { always: boolean }) {
  const [shown] = useState(always || Boolean(page.text));
  return shown ? <NotePage {...page} /> : null;
}

export function CallNotes({ hostId, customerId, name, max, calls, open = CALL_NOTES_OPEN }: { hostId: string; customerId: string; name: string; max: number; calls: CallNote[]; open?: number }) {
  const said = useNotesSaid();
  const language = usePageLanguage();
  const entry = (call: CallNote) =>
    call.hosted ? (
      <NotePage key={call.callId} hostId={hostId} customerId={customerId} name={name} text={call.text} max={max} call={call} />
    ) : (
      <p key={call.callId} className="mt-3 px-4 text-xs opacity-70" data-call-day={call.callId}>
        <CallDay iso={call.startsAt} />
      </p>
    );
  const earlier = calls.slice(open);
  return (
    <>
      {calls.slice(0, open).map(entry)}
      {earlier.length > 0 && (
        <details className="mt-3" data-earlier-calls={earlier.length}>
          <summary className="cursor-pointer py-2 underline underline-offset-2">{earlierCallsSaid(said.notes, earlier.length, language)}</summary>
          {earlier.map(entry)}
        </details>
      )}
    </>
  );
}
