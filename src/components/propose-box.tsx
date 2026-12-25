"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { POP_LOOK_LARGE, showLargeAt } from "./pop-at";

/**
 * "Propose another time" on a waiting request, and "Invite" on an earlier one: the button, and the box its form
 * opens in (plans/156-propose-in-its-own-box.md; the founder, 21 December 2026: "after clicking this button … you
 * sort of don't expect the main screen to change"). Until then the form unfolded under the request and pushed the
 * rest of the list down.
 *
 * The box is the browser's own dialog, as the one before a "no" is (`DeclineSure`): the page behind is not greyed out (plans/172) and
 * stays as it was. On a computer it is a wide box; on a phone it fills the screen. "Close", the Escape key and a
 * press beside the box close it, and nothing is sent: only the form's own "Send to …" sends. What she marked or
 * typed stays in the form, and is there when she opens the box again.
 *
 * `children`: the form (`ProposeTimes`). It is on the page from the start and draws its calendar when the box is
 * first opened. `openAtStart`: the box is open when the page comes ("Invite" is a link to the page with this form).
 * `detail`: which request it is (the time asked for), because the box covers the list.
 */
export function ProposeBox({ id, invite = false, label, className, title, detail, close, openAtStart = false, children }: { id: string; invite?: boolean; label: string; className: string; title: string; detail?: ReactNode; close: string; openAtStart?: boolean; children: ReactNode }) {
  const name = useId();
  const box = useRef<HTMLDialogElement>(null);
  /** The press now under way began on the page beside the box. */
  const pressedBeside = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const open = () => {
    if (!box.current) return;
    // Under its own button (the founder, 23 December 2026: no box in the middle of the screen, nothing greyed out).
    if (!box.current.open) showLargeAt(box.current, opener.current);
    // The title has the keyboard, not a button: a key that was on its way to the page sends nothing.
    heading.current?.focus();
  };
  useEffect(() => {
    if (openAtStart) open();
  }, [openAtStart]);
  return (
    <>
      <button ref={opener} type="button" className={className} onClick={open} data-propose-open={id}>
        {label}
      </button>
      {/* A row can stand in the box over the home page's calendar, which is a dialog too. This box closing is not that
          one closing: React hands a dialog's "close" and "cancel" up to the dialogs around it, so they are stopped here. */}
      <dialog
        ref={box}
        aria-labelledby={`${name}-title`}
        onClose={(event) => event.stopPropagation()}
        onCancel={(event) => event.stopPropagation()}
        // A press beside the box: on the page around it, which is the dialog's own backdrop. (The box's inside fills the dialog.)
        // Only a press that began there: a time is marked by dragging, and a drag that ends beside the box is not a "close".
        onPointerDown={(event) => {
          pressedBeside.current = event.target === event.currentTarget;
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget && pressedBeside.current) event.currentTarget.close();
        }}
        className={`${POP_LOOK_LARGE} max-h-[calc(100dvh-2rem)] w-[min(60rem,calc(100vw-2rem))] max-w-none overflow-y-auto rounded-3xl border border-stone-300 bg-white p-0 text-start text-base text-stone-900 shadow-2xl max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:rounded-none max-sm:border-0`}
        data-propose-fold={id}
      >
        <div className="p-5" {...(invite ? { "data-invite-form": id } : { "data-propose": id })}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={`${name}-title`} ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">
                {title}
              </h2>
              {detail && <p className="mt-1 text-stone-600">{detail}</p>}
            </div>
            <button type="button" className="min-h-11 shrink-0 rounded border border-stone-300 px-4 py-1.5 font-medium" onClick={() => box.current?.close()} data-propose-close>
              {close}
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
