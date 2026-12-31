"use client";

import { closeBeside, pressBegan } from "@/components/pop-at";
import { useId, useRef } from "react";

/**
 * "Unlink" beside a connected account on the Hosting page, and the box that asks first (the founder, 30 December
 * 2026: the website unlinked at one press, while the phone apps already asked "Unlink Instagram?").
 *
 * This one box stands in the middle of the screen with the page greyed out behind it. Everywhere else a box opens
 * right at what was pressed (plans/172-no-centre-pop-ups.md); the founder chose the middle for this question
 * (30 December 2026, from two pictures: "I like Picture B"), because unlinking is something we discourage. He chose
 * it once more, for "Switch off membership" (./switch-off-button.tsx, plans/193). Those two are the only ones: do
 * not copy it to a third question without asking him. The Escape key and a press beside the box unlink nothing. "Not now" stands first,
 * and "Unlink" stays a small underlined word: a step that takes something away is never the big button.
 * Only the box's own "Unlink" sends the form the word stands in; the word itself sends nothing, so a press before
 * the scripts have loaded is lost and not an unlinking without the question. For the first half second the box's
 * "Unlink" does nothing: the second press of a double click is not a "yes".
 */
const TOO_SOON_MS = 500;

export function UnlinkButton({ label, says, sure }: { label: string; /** For a screen reader: "Unlink Instagram @anna". */ says: string; sure: { title: string; lines: string[]; yes: string; no: string } }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const sentence = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLButtonElement>(null);
  const openedAt = useRef(0);
  return (
    <>
      <button
        ref={word}
        type="button"
        aria-label={says}
        className="underline underline-offset-2"
        data-unlink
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
      <dialog
        ref={box}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-sentence`}
        onPointerDown={pressBegan}
        onClick={closeBeside}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-5 text-start text-base text-stone-900 shadow-2xl backdrop:bg-black/50"
        data-unlink-sure
      >
        <h2 id={`${id}-title`} className="text-lg font-bold">
          {sure.title}
        </h2>
        <div id={`${id}-sentence`} ref={sentence} tabIndex={-1} className="mt-2 space-y-1 outline-none">
          {sure.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-5">
          <button type="button" className="min-h-11 rounded border border-stone-300 px-5 py-2 font-medium" onClick={() => box.current?.close()}>
            {sure.no}
          </button>
          <button
            type="button"
            className="text-sm underline underline-offset-2 opacity-70"
            data-unlink-yes
            onClick={() => {
              const form = word.current?.form;
              if (!form || Date.now() - openedAt.current < TOO_SOON_MS) return;
              box.current?.close();
              form.requestSubmit();
            }}
          >
            {sure.yes}
          </button>
        </div>
      </dialog>
    </>
  );
}
