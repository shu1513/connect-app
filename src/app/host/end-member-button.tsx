"use client";

import { POP_LOOK, closeBeside, pressBegan, showAt } from "@/components/pop-at";
import { useId, useRef } from "react";

/**
 * "End membership" on a member's row, and the box that asks first (the founder, 16 December 2026: a pop-up,
 * "Are you sure you want to…", in place of the tick "End it for good").
 *
 * The box is the browser's own dialog, as the box before a call is cancelled is (src/app/calls/[id]/cancel-button.tsx):
 * the page behind is not greyed out (a little box right at the button: `showAt`, plans/172), and the Escape key ends nothing. When it opens its sentence has the keyboard, not a
 * button, so a key that was on its way to the page cannot answer it. Only the box's own "End membership" writes the
 * "sure" the server asks for and sends the form the button stands in; the red button sends nothing by itself, so a
 * press before the scripts have loaded is lost and not an ending without the question.
 *
 * The box opens right at the red button. Even so, its own
 * "End membership" does nothing for the first half second: the second press of a double click is not a "yes".
 *
 * The box holds a field for a few words to the member (plans/196-a-message-when-she-ends-a-membership.md). It goes
 * with the form only on the box's own "End membership"; empty, nothing is sent with the ending.
 */
const TOO_SOON_MS = 500;

export function EndMemberButton({ label, sure, message }: { label: string; sure: { title: string; words: string; yes: string; no: string }; /** The box for a few words to the member (plans/196): its hint, and the longest message in characters (the server counts again). */ message: { hint: string; max: number } }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const sentence = useRef<HTMLParagraphElement>(null);
  const yes = useRef<HTMLInputElement>(null);
  const openedAt = useRef(0);
  return (
    <>
      <input ref={yes} type="hidden" name="sure" defaultValue="" />
      <button
        type="button"
        className="rounded border border-red-600 px-3 py-1.5 text-sm text-red-600"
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
        onPointerDown={pressBegan} onClick={closeBeside} className={`${POP_LOOK} w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-5 text-start text-base text-stone-900 shadow-2xl`}
        data-end-sure
      >
        <h2 id={`${id}-title`} className="text-lg font-bold">
          {sure.title}
        </h2>
        <p id={`${id}-sentence`} ref={sentence} tabIndex={-1} className="mt-2 outline-none">
          {sure.words}
        </p>
        {/* A few words to the member, sent with the ending and left out when empty (plans/196; the founder, 30 December 2026: it "would soften the blow"). It is a field of the form the button stands in. */}
        <textarea name="message" rows={2} maxLength={message.max} dir="auto" placeholder={message.hint} aria-label={message.hint} className="mt-3 block w-full rounded-2xl border border-neutral-400 bg-white p-3" data-end-message />
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            className="min-h-11 rounded bg-red-600 px-5 py-2 font-medium text-white"
            onClick={() => {
              if (!yes.current?.form || Date.now() - openedAt.current < TOO_SOON_MS) return;
              yes.current.value = "1";
              box.current?.close();
              yes.current.form.requestSubmit();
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
