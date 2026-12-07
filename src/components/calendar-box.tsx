"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * The box a pressed block opens (plans/93-calendar-pop-up.md): in the middle of the screen, over the calendar, with
 * the page behind dimmed; at the lower edge of a narrow screen, as wide as the screen. It is the browser's own
 * dialog, as the box for a call right now is: the Escape key closes it, and the keyboard goes back to the block
 * that opened it. The X and a press beside the box close it too. When it opens, its heading has the keyboard, not a
 * button: a key she was about to press on the page behind cannot answer a request.
 *
 * `chosen` names what it holds, and is empty while it is closed: then it holds nothing at all.
 */
export function CalendarBox({ chosen, title, onClose, children }: { chosen: string; title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const open = chosen !== "";
  useEffect(() => {
    const dialog = box.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      heading.current?.focus();
    } else if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={box}
      aria-labelledby="calendar-box-heading"
      onClose={onClose}
      // A press beside the box: on the dimmed page, which is the dialog's own backdrop. (The box's inside fills the dialog, so a press inside is never on the dialog itself.)
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl border border-stone-300 bg-white p-0 text-left text-base text-stone-900 shadow-2xl backdrop:bg-black/50 max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
      data-calendar-chosen={chosen}
    >
      {open && (
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id="calendar-box-heading" ref={heading} tabIndex={-1} className="pt-2 text-lg font-bold outline-none">
              {title}
            </h2>
            <button type="button" onClick={() => box.current?.close()} aria-label="Close" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4]" data-calendar-close>
              ✕
            </button>
          </div>
          <div className="mt-3">{children}</div>
        </div>
      )}
    </dialog>
  );
}
