"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { POP_LOOK_LARGE, pressedLast, showLargeAt, watchPresses } from "./pop-at";

/**
 * The box a pressed block opens (plans/93-calendar-pop-up.md): right at the pressed block, over the calendar, with
 * nothing greyed out (plans/172); at the lower edge of a narrow screen, as wide as the screen. It is the browser's own
 * dialog, as the box for a call right now is: the Escape key closes it, and the keyboard goes back to the block
 * that opened it. The X and a press beside the box close it too. When it opens, its heading has the keyboard, not a
 * button: a key she was about to press on the page behind cannot answer a request.
 *
 * `chosen` names what it holds, and is empty while it is closed: then it holds nothing at all. `close`: what a screen
 * reader says for the X, in the language of the screen that opens the box (plans/171, piece 2d).
 */
export function CalendarBox({ chosen, title, close, onClose, children }: { chosen: string; title: string; close: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const open = chosen !== "";
  useEffect(() => watchPresses(), []);
  useEffect(() => {
    const dialog = box.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // At the block that was pressed (the founder, 23 December 2026: no box in the middle of the screen, nothing greyed out).
      showLargeAt(dialog, pressedLast());
      heading.current?.focus();
    } else if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={box}
      aria-labelledby="calendar-box-heading"
      onClose={onClose}
      // A press beside the box: on the page around it, which is the dialog's own backdrop. (The box's inside fills the dialog, so a press inside is never on the dialog itself.)
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={`${POP_LOOK_LARGE} max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl border border-stone-300 bg-white p-0 text-start text-base text-stone-900 shadow-2xl max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none`}
      data-calendar-chosen={chosen}
    >
      {open && (
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id="calendar-box-heading" ref={heading} tabIndex={-1} className="pt-2 text-lg font-bold outline-none">
              {title}
            </h2>
            <button type="button" onClick={() => box.current?.close()} aria-label={close} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4]" data-calendar-close>
              ✕
            </button>
          </div>
          <div className="mt-3">{children}</div>
        </div>
      )}
    </dialog>
  );
}
