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
  // The browser tells of a closing ("close") a moment after it. By then she may have pressed another block, and that
  // late word must not close the new box. So every closing goes through `onClose` first, the effect below then shuts
  // the box, and the "close" of a closing it did itself is passed over: this counts the ones still on their way.
  // (The browser sends exactly one "close" for each shutting of an open box, in order, so the count cannot slip.)
  const ownClosings = useRef(0);
  // (What the screen wants told of a closing, as it stands now: the effect below runs only when the box opens or shuts.)
  const tell = useRef(onClose);
  useEffect(() => {
    tell.current = onClose;
  });
  useEffect(() => watchPresses(), []);
  useEffect(() => {
    const dialog = box.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // At the block that was pressed (the founder, 23 December 2026: no box in the middle of the screen, nothing greyed out).
      showLargeAt(dialog, pressedLast());
      heading.current?.focus();
    } else if (!open && dialog.open) {
      ownClosings.current++;
      dialog.close();
      // The screen is told at once, as the late "close" told it before: it may have shut the box only because the
      // pressed block is no longer in view, and what it still holds as chosen must not open the box again by itself.
      tell.current();
    }
  }, [open]);
  return (
    <dialog
      ref={box}
      aria-labelledby="calendar-box-heading"
      // The Escape key (and the back gesture of a phone). Only this box's own: React hands the "cancel" and "close" of
      // a box inside it up to here, and that one closing is not this one closing.
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      // Only a closing the browser did by itself is news here (it may shut a box without asking first).
      onClose={(event) => {
        if (event.target !== event.currentTarget) return;
        if (ownClosings.current > 0) ownClosings.current--;
        else onClose();
      }}
      // A press beside the box: on the page around it, which is the dialog's own backdrop. (The box's inside fills the dialog, so a press inside is never on the dialog itself.)
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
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
            <button type="button" onClick={() => onClose()} aria-label={close} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4]" data-calendar-close>
              ✕
            </button>
          </div>
          <div className="mt-3">{children}</div>
        </div>
      )}
    </dialog>
  );
}
