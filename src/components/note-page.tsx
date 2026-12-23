"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { saveNoteNow, type NoteSaved } from "@/app/contacts/actions";
import type { CheckIn } from "@/lib/home/check-in";
import { NOTE_PAGE_WORDS, noteDayLine, noteToSave, tidyNote, withDayLine } from "@/lib/people/note-rules";
import { useCheckInBell } from "./check-in-bell";

/** How long after the last key a change is saved. */
const WAIT_MS = 800;
/** From this many characters before the limit, the page says how much room is left. */
const SAY_ROOM_LEFT_FROM = 500;

/**
 * A host's private notes about one customer, as one page (plans/139-a-persons-box-and-notes.md; the founder,
 * 16 December 2026: not "like filling in a job application", but "like the notes you see on Mac or iPhone"). No
 * boxes and no "Save": a change is saved a moment after she stops typing, and when she leaves the field. Only the
 * host ever sees it. Whether she may keep it is decided on the server (saveHostNote); a page draws this only for a
 * host it has already asked about.
 *
 * One save at a time; a change made while one is under way is saved after it. A save goes through only if the
 * stored note is still the one this page last showed or saved, so two open pages never overwrite each other
 * silently; a refusal is said in the page, and what she typed stays.
 *
 * `hostId`: who the page was drawn for; the server saves for nobody else (rule 6). `callAt`: on the page after a
 * call, that call's start. A tap into the notes then writes the call's day on a new line at the end, for her to
 * type under; that line is never saved bare (rule 7). `max` is handed in by the page.
 */
export function NotePage({ hostId, customerId, name, text, max, callAt, onStored, onProblem }: { hostId: string; customerId: string; name: string; text: string | null; max: number; callAt?: string; onStored?: (hasNote: boolean) => void; /** A save was refused: a page folded shut opens, so that she sees it. */ onProblem?: () => void }) {
  const [value, setValue] = useState(text ?? "");
  const [status, setStatus] = useState<"" | "saving" | "saved">(text ? "saved" : "");
  const [problem, setProblem] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  /** What is in the page now, for a save that starts later. */
  const latest = useRef(value);
  /** The note as the server last said it is stored ("": none). */
  const stored = useRef(tidyNote(text ?? ""));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  /** After a refusal that saving again cannot mend: nothing more is sent from this page. */
  const stopped = useRef(false);
  /** The date line this page wrote in, while it stands in the note. */
  const dayLine = useRef<string | null>(null);
  /** She took the date line out herself: the page writes no other. */
  const noDayLine = useRef(false);
  /** "Add a note…" was pressed: the focus that follows puts the cursor at the end. */
  const toEnd = useRef(false);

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
      const next = noteToSave(latest.current, dayLine.current);
      if (next === stored.current) {
        setStatus(next === "" ? "" : "saved");
        break;
      }
      setStatus("saving");
      let answer: NoteSaved;
      try {
        answer = await saveNoteNow({ hostId, customerId, text: next, shown: stored.current === "" ? null : stored.current });
      } catch {
        answer = { ok: false, error: NOTE_PAGE_WORDS.wentWrong, stop: false };
      }
      if (!answer.ok) {
        stopped.current = answer.stop;
        setProblem(answer.error);
        setStatus("");
        onProblem?.();
        break;
      }
      stored.current = answer.stored ?? "";
      setProblem(null);
      onStored?.(stored.current !== "");
    }
    saving.current = false;
  }, [hostId, customerId, onStored, onProblem]);

  /** A change: saved a moment after the last key. */
  function typed(next: string) {
    // The date line is the page's own only while it stands there as written. Once she took it out or changed it, a
    // date she writes herself is hers, and saved like any other line.
    if (dayLine.current !== null && !next.split("\n").some((line) => line.trim() === dayLine.current)) {
      dayLine.current = null;
      noDayLine.current = true;
    }
    show(next);
    if (stopped.current) return;
    if (timer.current) clearTimeout(timer.current);
    if (noteToSave(next, dayLine.current) === stored.current) {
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
    let next: string | null = null;
    if (callAt && dayLine.current === null && !noDayLine.current) {
      // The page after a call: that day's date on a new line at the end, for her to type under.
      const line = noteDayLine(new Date(callAt));
      next = withDayLine(latest.current, line, max);
      if (next !== null) dayLine.current = line;
    }
    if (next === null && pressedAdd && latest.current.trim() !== "") {
      const spaced = `${latest.current.trimEnd()}\n\n`;
      if (spaced.length < max) next = spaced;
    }
    if (next !== null) show(next);
    // After the browser has put the cursor where the tap was: to the end.
    if (next !== null || pressedAdd) requestAnimationFrame(() => el?.setSelectionRange(el.value.length, el.value.length));
  }

  function left() {
    setFocused(false);
    // A date line with nothing under it goes again, and so does empty space at the end. Neither is a change to save.
    const bare = dayLine.current !== null && noteToSave(latest.current, dayLine.current) !== tidyNote(latest.current);
    const next = bare ? noteToSave(latest.current, dayLine.current) : latest.current.trimEnd();
    if (bare) dayLine.current = null;
    if (next !== latest.current) show(next);
    void save();
  }

  // The page is as tall as its text: no bar to scroll inside it.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  // And again when it gets narrower or wider (a turned phone, a resized window, a page unfolded), since its lines then break elsewhere.
  useEffect(() => {
    const el = area.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    // A change waits (also one a refusal left unsaved), or a save is under way (also one whose change she has undone
    // since: the server may still take it).
    const waiting = () => saving.current || noteToSave(latest.current, dayLine.current) !== stored.current;
    // Leaving then asks first (rule 6): closing or reloading the page is the browser's own question...
    const ask = (event: BeforeUnloadEvent) => {
      if (waiting()) event.preventDefault();
    };
    // ...and a link inside Connect, "Sign out" (marked `data-leaves`) or "Message" (the form marked `data-write-to`,
    // which opens the conversation's page), is asked here, as on the hours grid.
    const leaving = (event: MouseEvent) => {
      if (!waiting()) return;
      const link = event.target instanceof Element ? event.target.closest("a[href], [data-leaves], [data-write-to]") : null;
      if (!link || link.getAttribute("target") === "_blank" || event.defaultPrevented) return;
      // A link opened in a new tab or window leaves this page where it is.
      if (link.matches("a[href]") && (event.metaKey || event.ctrlKey || event.shiftKey)) return;
      if (!window.confirm(NOTE_PAGE_WORDS.leave)) {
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
  }, [save]);

  const room = max - value.length;
  return (
    <div className="mt-3 rounded-[14px] bg-[#fff7ed] px-4 pt-2.5 pb-4 text-base focus-within:ring-2 focus-within:ring-[#fdba74]" data-note-page={customerId}>
      <p className="flex justify-between text-xs opacity-70">
        <span>{NOTE_PAGE_WORDS.label}</span>
        {/* Always on the page, filled when there is something to say: a screen reader announces a change inside it. */}
        <span role="status" data-note-status>
          {status === "saving" ? NOTE_PAGE_WORDS.saving : status === "saved" ? NOTE_PAGE_WORDS.saved : ""}
        </span>
      </p>
      <textarea
        ref={area}
        rows={1}
        maxLength={max}
        value={value}
        aria-label={NOTE_PAGE_WORDS.about(name)}
        placeholder={NOTE_PAGE_WORDS.empty}
        onChange={(event) => typed(event.target.value)}
        onFocus={entered}
        onBlur={left}
        className="mt-1.5 block w-full resize-none overflow-hidden border-0 bg-transparent p-0 leading-relaxed outline-none placeholder:text-[#1c1917]/45"
      />
      {/* The sign that more can be written (rule: "how would someone know they can edit it?", the founder). Not while she is writing. */}
      {!focused && value.trim() !== "" && (
        <button
          type="button"
          className="mt-3 block w-full text-left text-[#1c1917]/45"
          style={{ minHeight: 0 }}
          onClick={() => {
            toEnd.current = true;
            area.current?.focus();
          }}
        >
          {NOTE_PAGE_WORDS.add}
        </button>
      )}
      {room <= SAY_ROOM_LEFT_FROM && <p className="mt-2 text-sm opacity-70">{NOTE_PAGE_WORDS.left(Math.max(0, room))}</p>}
      {problem && (
        <p role="alert" className="mt-2 rounded border border-red-600 p-3 text-sm">
          {problem} {NOTE_PAGE_WORDS.kept}
        </p>
      )}
    </div>
  );
}

/**
 * On the page about one person (plans/164-we-talked.md): the round button with a pencil on paper beside "Message",
 * and the notes page it opens there. An orange dot on the button says a note is already there. `children`: what stands
 * left of the button (the "Message" form), handed in by the page.
 *
 * The page is made on the first opening and then only hidden, so that what she typed and a save under way are kept
 * while it is folded shut.
 */
export function NoteBehindPencil({ children, hostId, customerId, name, text, max, checkIn, startOpen = false }: { children?: ReactNode; hostId: string; customerId: string; name: string; text: string | null; max: number; checkIn?: CheckIn | null; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [made, setMade] = useState(startOpen);
  const reminder = useCheckInBell({ hostId, customerId, name, checkIn });
  const [hasNote, setHasNote] = useState(Boolean(text));
  const showIt = useCallback(() => setOpen(true), []);
  return (
    <>
      <div className="mt-3 flex items-center gap-3">
        {children}
        <button
          type="button"
          aria-expanded={open}
          aria-label={NOTE_PAGE_WORDS.about(name)}
          data-note-pencil={hasNote ? "note" : "empty"}
          className={`relative inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-neutral-500 p-0 ${open ? "bg-[#ffedd5]" : ""}`}
          onClick={() => {
            setMade(true);
            setOpen(!open);
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6" />
            <path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z" />
          </svg>
          {hasNote && <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-white bg-[#c2410c]" />}
        </button>
        {reminder.bell}
      </div>
      {reminder.under}
      {made && (
        <div hidden={!open}>
          <NotePage hostId={hostId} customerId={customerId} name={name} text={text} max={max} onStored={setHasNote} onProblem={showIt} />
        </div>
      )}
    </>
  );
}
