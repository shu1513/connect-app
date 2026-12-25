"use client";

import { POP_LOOK, closeBeside, pressBegan, showAt } from "@/components/pop-at";
import { useId, useRef, useState } from "react";

/**
 * "Block [name]" on the website, and the box that asks first (plans/143-a-block-follows-the-cancelling-rule.md; the
 * founder, 17 December 2026: "for permanent things such as blocking, we should have 'confirm' or 'cancel'", and
 * "in case someone accidentally click it"). The box says what the block ends before anything is ended.
 *
 * The box is the browser's own dialog, as the box before a membership is ended is (src/app/host/end-member-button.tsx):
 * the page behind is not greyed out (a little box right at the button: `showAt`, plans/172), and the Escape key blocks nobody. When it opens its sentence has the keyboard, not a
 * button, so a key that was on its way to the page cannot answer it. Only the box's own "Block" sends the form the
 * button stands in; the button on the page sends nothing by itself, so a press before the scripts have loaded is
 * lost and not a block without the question.
 *
 * "Delete" under a host's own text post asks through this same box (plans/144-text-posts-by-hosts.md). `quote`: the
 * start of that post, shown in the box, because the box covers the list and she must see which post it is.
 *
 * The founder's "Take down" on a text post asks through it too, with `field`: one line that must be filled, inside
 * the box (which rule it is about). The box's own "yes" does nothing while that line is empty. With script switched
 * off there is no box: the line then stands on the page beside the button, and the button sends the form itself.
 * (A press before the page's script has loaded sends no line at all, and the server changes nothing without one.)
 *
 * The box opens right at the button. Even so, its own "Block"
 * does nothing for the first half second: the second press of a double click is not a "yes".
 */
const TOO_SOON_MS = 500;

type Field = { name: string; label: string; maxLength: number };

export function BlockSure({ label, className, sure, quote, field }: { label: string; className: string; sure: { title: string; words?: string; yes: string; no: string }; quote?: string; field?: Field }) {
  const id = useId();
  const line = useRef<HTMLInputElement>(null);
  const [missing, setMissing] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const sentence = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const openedAt = useRef(0);
  return (
    <>
      {field && (
        // Only with script switched off: the line on the page itself.
        <noscript>
          <label>
            {field.label} <input name={field.name} required maxLength={field.maxLength} dir="auto" className="rounded border border-neutral-400 bg-transparent px-2 py-1" />
          </label>{" "}
        </noscript>
      )}
      <button
        ref={button}
        type={field ? "submit" : "button"}
        className={className}
        onClick={(event) => {
          event.preventDefault();
          if (!box.current) return;
          if (!box.current.open) {
            showAt(box.current, event.currentTarget);
            openedAt.current = Date.now();
          }
          (field ? line : sentence).current?.focus();
        }}
      >
        {label}
      </button>
      {/* (Its own colours and size: the box stands in lines of small grey text.) */}
      <dialog
        ref={box}
        aria-labelledby={`${id}-title`}
        aria-describedby={sure.words ? `${id}-sentence` : undefined}
        onPointerDown={pressBegan} onClick={closeBeside} className={`${POP_LOOK} w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-5 text-start text-base font-normal text-stone-900 opacity-100 shadow-2xl`}
        data-block-sure
      >
        <h2 id={`${id}-title`} className="text-lg font-bold">
          {sure.title}
        </h2>
        {quote && (
          <p className="mt-2 border-s-4 border-stone-300 ps-3 break-words text-stone-600" dir="auto" data-sure-quote>
            {quote}
          </p>
        )}
        {sure.words && (
          <p id={`${id}-sentence`} ref={sentence} tabIndex={-1} className="mt-2 outline-none">
            {sure.words}
          </p>
        )}
        {field && (
          <label className="mt-3 block text-sm">
            {field.label}
            <input
              ref={line}
              name={field.name}
              maxLength={field.maxLength}
              dir="auto"
              aria-invalid={missing}
              onChange={() => setMissing(false)}
              className={`mt-1 block w-full rounded border bg-transparent px-2 py-1 text-base ${missing ? "border-red-600" : "border-neutral-400"}`}
            />
          </label>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            className="min-h-11 rounded bg-red-600 px-5 py-2 font-medium text-white"
            onClick={() => {
              if (!button.current?.form || Date.now() - openedAt.current < TOO_SOON_MS) return;
              // The line must be filled: the box stays open, with the keyboard in the line.
              if (field && !line.current?.value.trim()) {
                setMissing(true);
                line.current?.focus();
                return;
              }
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
