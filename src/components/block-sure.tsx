"use client";

import { useId, useRef } from "react";

/**
 * "Block [name]" on the website, and the box that asks first (plans/143-a-block-follows-the-cancelling-rule.md; the
 * founder, 17 December 2026: "for permanent things such as blocking, we should have 'confirm' or 'cancel'", and
 * "in case someone accidentally click it"). The box says what the block ends before anything is ended.
 *
 * The box is the browser's own dialog, as the box before a membership is ended is (src/app/host/end-member-button.tsx):
 * the page behind is dimmed, and the Escape key blocks nobody. When it opens its sentence has the keyboard, not a
 * button, so a key that was on its way to the page cannot answer it. Only the box's own "Block" sends the form the
 * button stands in; the button on the page sends nothing by itself, so a press before the scripts have loaded is
 * lost and not a block without the question.
 *
 * "Delete" under a host's own text post asks through this same box (plans/144-text-posts-by-hosts.md). `quote`: the
 * start of that post, shown in the box, because the box covers the list and she must see which post it is.
 *
 * The box opens in the middle of the screen, which can be right where the button was pressed. So its own "Block"
 * does nothing for the first half second: the second press of a double click is not a "yes".
 */
const TOO_SOON_MS = 500;

export function BlockSure({ label, className, sure, quote }: { label: string; className: string; sure: { title: string; words: string; yes: string; no: string }; quote?: string }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const sentence = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const openedAt = useRef(0);
  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        onClick={() => {
          if (!box.current) return;
          if (!box.current.open) {
            box.current.showModal();
            openedAt.current = Date.now();
          }
          sentence.current?.focus();
        }}
      >
        {label}
      </button>
      {/* (Its own colours and size: the box stands in lines of small grey text.) */}
      <dialog
        ref={box}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-sentence`}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-5 text-left text-base font-normal text-stone-900 opacity-100 shadow-2xl backdrop:bg-black/50"
        data-block-sure
      >
        <h2 id={`${id}-title`} className="text-lg font-bold">
          {sure.title}
        </h2>
        {quote && (
          <p className="mt-2 border-l-4 border-stone-300 pl-3 break-words text-stone-600" data-sure-quote>
            {quote}
          </p>
        )}
        <p id={`${id}-sentence`} ref={sentence} tabIndex={-1} className="mt-2 outline-none">
          {sure.words}
        </p>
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
