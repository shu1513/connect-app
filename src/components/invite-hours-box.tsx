"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";

/**
 * The box "Invite Sam" (plans/163-add-time-then-invite.md; the founder, 22 December 2026): a host pressed "Invite Sam
 * to your membership" and her hours have no room for one more member. The box holds the calendar of her hours.
 *
 * The button that opens it is a link to the same page with the box named in its address, so the page draws the box,
 * and it is open when it comes. It is the browser's own dialog, as the box of "Propose another time" is: the page
 * behind is not greyed out (plans/172) and stays as it was; on a phone it fills the screen. "Close", the Escape key and a press beside
 * the box close it: the address goes back to the page's own (`closeTo`), nothing is saved and nobody is invited.
 */
export function InviteHoursBox({ title, close, closeTo, children }: { title: string; close: string; closeTo: string; children: ReactNode }) {
  const router = useRouter();
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /** The press now under way began on the page beside the box. */
  const pressedBeside = useRef(false);
  useEffect(() => {
    const dialog = box.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    // The title has the keyboard, not a button: a key that was on its way to the page sends nothing.
    heading.current?.focus();
  }, []);
  return (
    <dialog
      ref={box}
      aria-labelledby="invite-hours-title"
      // Only this box closing: the calendar's own small boxes are dialogs inside it, and React hands their "close" up.
      onClose={(event) => {
        if (event.target === event.currentTarget) router.replace(closeTo, { scroll: false });
      }}
      // A press beside the box, and only one that began there: hours are painted by dragging, and a drag that ends beside the box is not a "close".
      onPointerDown={(event) => {
        pressedBeside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressedBeside.current) event.currentTarget.close();
      }}
      // (It opens with the page, so nothing was pressed here: it stands at the top of the screen, not in the middle, and nothing is greyed out. The founder, 23 December 2026.)
      className="mx-auto mt-4 mb-auto max-h-[calc(100dvh-2rem)] w-[min(60rem,calc(100vw-2rem))] max-w-none overflow-y-auto rounded-3xl border border-stone-300 bg-white p-0 text-start text-base text-stone-900 shadow-2xl backdrop:bg-transparent max-sm:m-auto max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:rounded-none max-sm:border-0"
      data-invite-hours
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <h2 id="invite-hours-title" ref={heading} tabIndex={-1} className="pt-2 text-lg font-bold outline-none">
            {title}
          </h2>
          <button type="button" className="min-h-11 shrink-0 rounded border border-stone-300 px-4 py-1.5 font-medium" onClick={() => box.current?.close()} data-invite-hours-close>
            {close}
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
