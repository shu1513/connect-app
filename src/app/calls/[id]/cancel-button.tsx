"use client";

import { useRef } from "react";

/**
 * "Cancel this call", and, where cancelling has to be said first, the box that asks
 * (plans/127-host-warned-before-cancelling-a-members-call.md; the founder, 15 December 2026: "before the host
 * cancel's a member's reservation we tell the host with a pop up"). `sure` is the box, or null: then this is the
 * plain button, and what cancelling means stands on the page above it.
 *
 * The box is the browser's own dialog, as the box before a large tip is (src/app/tips/new/sure.tsx): the page behind
 * is dimmed, and the Escape key keeps the call. When it opens its sentence has the keyboard, not a button, so a key
 * that was on its way to the page cannot answer it. "Cancel the call" sends the form the button stands in. The
 * button of a call with a box sends nothing by itself, so a press before the scripts have loaded is lost and not a
 * cancellation without the question.
 */
export function CancelCallButton({ label, sure }: { label: string; sure: { title: string; words: string; yes: string; no: string } | null }) {
  const box = useRef<HTMLDialogElement>(null);
  const sentence = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type={sure === null ? "submit" : "button"}
        className="mt-2 rounded border border-red-600 px-3 py-1.5 text-red-600"
        onClick={() => {
          if (sure === null || !box.current) return;
          if (!box.current.open) box.current.showModal();
          sentence.current?.focus();
        }}
      >
        {label}
      </button>
      {sure !== null && (
        <dialog
          ref={box}
          aria-labelledby="cancel-sure-title"
          aria-describedby="cancel-sure-sentence"
          className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-5 text-left text-base text-stone-900 shadow-2xl backdrop:bg-black/50"
          data-cancel-sure
        >
          <h2 id="cancel-sure-title" className="text-lg font-bold">
            {sure.title}
          </h2>
          <p id="cancel-sure-sentence" ref={sentence} tabIndex={-1} className="mt-2 outline-none">
            {sure.words}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              className="min-h-11 rounded bg-red-600 px-5 py-2 font-medium text-white"
              onClick={() => {
                box.current?.close();
                button.current?.form?.requestSubmit();
              }}
            >
              {sure.yes}
            </button>
            <button type="button" className="min-h-11 rounded border border-stone-300 px-5 py-2 font-medium" onClick={() => box.current?.close()}>
              {sure.no}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
