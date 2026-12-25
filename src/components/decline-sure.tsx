"use client";

import { POP_LOOK, closeBeside, pressBegan, showAt } from "@/components/pop-at";
import { useId, useRef, type ReactNode } from "react";

/**
 * "Decline" on a waiting request, and the box that asks first (the founder, 21 December 2026: "when the host clicks
 * decline, then there is a confirmation pop up, that is where the host can optionally write the note", "in case
 * someone clicked on decline by accident"). Her own words with the "no" (plans/155-away-pause-invitation-and-note.md,
 * rule 30) are typed in the box itself: an empty field, with no link to unfold first.
 *
 * The box is the browser's own dialog, as the box before a block is (`BlockSure`): the page behind is not greyed out (a little box right at the button: `showAt`, plans/172), and
 * the Escape key declines nobody. Only the box's own "Decline" sends the form the button stands in; the button on
 * the page sends nothing by itself, so a press before the scripts have loaded is lost and not a "no" without the
 * question. The field is in that same form, and is sent only with that press: words she typed and then left with
 * "Cancel" go nowhere, and are still there when she opens the box again.
 *
 * When the box opens its title has the keyboard, not a button and not the field: a key that was on its way to the
 * page answers nothing, and a phone does not put its keyboard over the box of someone who writes no note. The box's
 * own "Decline" does nothing for the first half second, so the second press of a double click is not a "yes".
 *
 * `detail`: which request it is (its time), because the box covers the list.
 */
const TOO_SOON_MS = 500;

export function DeclineSure({ label, className, sure, note, detail }: { label: string; className: string; sure: { title: string; yes: string; no: string }; note: { label: string; placeholder: string; max: number } | null; detail?: ReactNode }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const openedAt = useRef(0);
  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        onClick={(event) => {
          if (!box.current) return;
          if (!box.current.open) {
            showAt(box.current, event.currentTarget);
            openedAt.current = Date.now();
          }
          title.current?.focus();
        }}
      >
        {label}
      </button>
      {/* (Its own colours and size: the box stands in a row of small text.) */}
      {/* A row can stand in the box over the calendar, which is a dialog too. This box closing is not that one closing:
          React hands a dialog's "close" and "cancel" up to the dialogs around it, so they are stopped here. */}
      <dialog ref={box} aria-labelledby={`${id}-title`} onClose={(event) => event.stopPropagation()} onCancel={(event) => event.stopPropagation()} onPointerDown={pressBegan} onClick={closeBeside} className={`${POP_LOOK} w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-5 text-start text-base font-normal text-stone-900 opacity-100 shadow-2xl`} data-decline-sure>
        <h2 id={`${id}-title`} ref={title} tabIndex={-1} className="text-lg font-bold outline-none">
          {sure.title}
        </h2>
        {detail && <p className="mt-1 text-stone-600">{detail}</p>}
        {note && <textarea name="note" rows={3} maxLength={note.max} placeholder={note.placeholder} aria-label={note.label} dir="auto" className="mt-3 block w-full rounded border border-neutral-400 bg-transparent p-2 text-base" />}
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            className="min-h-11 rounded bg-red-600 px-5 py-2 font-medium text-white"
            onClick={() => {
              if (!button.current?.form || Date.now() - openedAt.current < TOO_SOON_MS) return;
              box.current?.close();
              button.current.form.requestSubmit();
            }}
          >
            {sure.yes}
          </button>
          <button type="button" className="min-h-11 rounded border border-stone-300 px-5 py-2 font-medium" onClick={() => box.current?.close()}>
            {sure.no}
          </button>
        </div>
      </dialog>
    </>
  );
}
