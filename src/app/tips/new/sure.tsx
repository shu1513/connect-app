"use client";

import { POP_LOOK, closeBeside, pressBegan, showAt, tooSoon } from "@/components/pop-at";
import { useRef } from "react";

/**
 * The button that leads to the card step, and, for a large tip, the box that asks first (plans/118, decision 8; the
 * founder, 11 December 2026: "sending {host name} a gratitude of $500", "Confirm" and "Cancel"; "a thank-you of" since
 * 23 December 2026). `sure` is the box's sentence,
 * or null for a tip that needs no box: then this is the plain button.
 *
 * The box is the browser's own dialog, as the calendar's box is: the page behind is not greyed out (a little box right at the button: `showAt`, plans/172), and the Escape key is
 * "Cancel". When it opens its sentence has the keyboard, not a button, so a key that was on its way to the page
 * cannot answer it. "Confirm" sends the form the button stands in. The button of a tip with a box sends nothing by
 * itself, so a press before the scripts have loaded is lost and not a tip without the question.
 *
 * `said`: the three buttons' words in the reader's language, handed over by the page (plans/171, part 4, piece 4k).
 */
export function ContinueToCard({ sure, said }: { sure: string | null; said: { goOn: string; confirm: string; cancel: string } }) {
  const box = useRef<HTMLDialogElement>(null);
  const sentence = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        // With a box, a plain button: a press before the page's scripts have loaded must not send the form past it.
        type={sure === null ? "submit" : "button"}
        className="mt-4 rounded bg-blue-600 px-4 py-2 font-medium text-white"
        onClick={(event) => {
          if (sure === null || !box.current) return;
          if (!box.current.open) showAt(box.current, event.currentTarget);
          sentence.current?.focus();
        }}
      >
        {said.goOn}
      </button>
      {sure !== null && (
        <dialog
          ref={box}
          aria-labelledby="tip-sure-sentence"
          onPointerDown={pressBegan} onClick={closeBeside} className={`${POP_LOOK} w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-5 text-start text-base text-stone-900 shadow-2xl`}
          data-tip-sure
        >
          <p id="tip-sure-sentence" ref={sentence} tabIndex={-1} className="text-lg font-bold outline-none">
            {sure}
          </p>
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              className="rounded bg-blue-600 px-5 py-2 font-medium text-white"
              onClick={() => {
                // (Not in the first half second: the second press of a double click is not a "yes".)
                if (tooSoon(box.current)) return;
                box.current?.close();
                button.current?.form?.requestSubmit();
              }}
            >
              {said.confirm}
            </button>
            <button type="button" className="rounded border border-stone-300 px-5 py-2 font-medium" onClick={() => box.current?.close()}>
              {said.cancel}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
