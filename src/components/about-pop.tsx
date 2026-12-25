"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * The small "i" in a circle beside a title, and the little box it opens right under it (plans/168-follow-up.md;
 * the founder, 23 December 2026: not a box in the middle of the screen with the page greyed out, "just a little
 * popup where you clicked and you can 'x' it"). The rest of the page stays as it is and can be used. Its own ✕, the
 * "i" again, the Escape key or a press anywhere else close it.
 *
 * The box hangs from the nearest positioned parent: put `relative` on the row the title and the "i" stand in.
 *
 * `close`: what a screen reader hears for the ✕, in the reader's language (the area "home-calendar", which first
 * wrote "Close"; plans/171, part 3, piece 3r). A page whose piece has not moved yet hands none, and it is English.
 */
export function AboutPop({ label, lead, lines, close = "Close" }: { label: string; /** A line that leads in; the lines under it are then drawn as short points. */ lead?: string; lines: ReadonlyArray<string>; close?: string }) {
  const [open, setOpen] = useState(false);
  const mark = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      const at = event.target;
      if (at instanceof Node && (box.current?.contains(at) || mark.current?.contains(at))) return;
      setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // The keyboard goes back to the "i" only from inside the box: from anywhere else on the page it stays where it is.
      if (box.current?.contains(document.activeElement)) mark.current?.focus();
      setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <>
      {/* The round mark is small; the button around it is a finger wide, and takes no room of the line's own. */}
      <button ref={mark} type="button" onClick={() => setOpen(!open)} aria-label={label} aria-expanded={open} aria-controls={open ? id : undefined} className="-my-3 inline-flex size-11 shrink-0 items-center justify-center" data-about-pop>
        <span aria-hidden className="inline-flex size-[18px] items-center justify-center rounded-full border border-[#57534e] font-serif text-xs leading-none font-bold text-[#57534e] italic">
          i
        </span>
      </button>
      {open && (
        <div
          ref={box}
          id={id}
          role="group"
          aria-label={label}
          // Tabbing out of the box closes it, so the keyboard never stands on a person hidden behind it.
          onBlur={(event) => {
            const to = event.relatedTarget;
            if (to instanceof Node && !event.currentTarget.contains(to) && !mark.current?.contains(to)) setOpen(false);
          }}
          className="absolute top-full start-0 z-20 mt-1 w-[min(22rem,100%)] rounded-2xl border border-stone-300 bg-white py-3 pe-11 ps-4 text-start text-sm font-normal text-stone-900 shadow-lg"
          data-about-box
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              mark.current?.focus();
            }}
            aria-label={close}
            className="absolute top-0 end-0 inline-flex size-11 items-center justify-center text-base text-[#57534e]"
          >
            ✕
          </button>
          {lead ? (
            <>
              <p className="font-semibold" data-about-lead>
                {lead}
              </p>
              <ul className="mt-1.5 list-disc space-y-1 ps-5">
                {lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          ) : (
            lines.map((line, at) => (
              <p key={line} className={at > 0 ? "mt-2" : undefined}>
                {line}
              </p>
            ))
          )}
        </div>
      )}
    </>
  );
}
