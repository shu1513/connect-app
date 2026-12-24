"use client";

import { POP_LOOK, closeBeside, pressBegan, showAt } from "@/components/pop-at";
import { useId, useRef } from "react";

/**
 * "Cancel request" in a row of "Your requests" on the home page (plans/141), and the box that asks first (the
 * founder, 16 December 2026: "Are you sure you want to cancel this request with {host name}?").
 *
 * Small grey text, not a button (the founder: a big button looks like an invitation to cancel). The box is the
 * browser's own dialog, as the one before "End membership" is (src/app/host/end-member-button.tsx): the page behind
 * is not greyed out (a little box right at the button: `showAt`, plans/172), the Escape key cancels nothing, and its sentence has the keyboard when it opens. Only the box's own
 * "Cancel request" sends the form this stands in. It does nothing for the first half second, so the second press of
 * a double click is not a "yes".
 */
const TOO_SOON_MS = 500;

export function CancelRequestLink({ label, sure }: { label: string; sure: { title: string; words: string; yes: string; no: string } }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const sentence = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const openedAt = useRef(0);
  return (
    <>
      <button
        ref={opener}
        type="button"
        className="min-h-11 text-sm text-[#78716c] underline underline-offset-2"
        onClick={(event) => {
          if (!box.current) return;
          if (!box.current.open) {
            showAt(box.current, event.currentTarget);
            openedAt.current = Date.now();
          }
          sentence.current?.focus();
        }}
      >
        {label}
      </button>
      <dialog
        ref={box}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-sentence`}
        onPointerDown={pressBegan} onClick={closeBeside} className={`${POP_LOOK} w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-5 text-left text-base text-stone-900 shadow-2xl`}
        data-cancel-request-sure
      >
        <h2 id={`${id}-title`} className="text-lg font-bold">
          {sure.title}
        </h2>
        <p id={`${id}-sentence`} ref={sentence} tabIndex={-1} className="mt-2 outline-none">
          {sure.words}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            className="min-h-11 rounded bg-red-600 px-5 py-2 font-medium text-white"
            onClick={() => {
              if (!opener.current?.form || Date.now() - openedAt.current < TOO_SOON_MS) return;
              box.current?.close();
              opener.current.form.requestSubmit();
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
