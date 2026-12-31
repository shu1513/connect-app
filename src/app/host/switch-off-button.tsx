"use client";

import { closeBeside, pressBegan } from "@/components/pop-at";
import { useId, useRef } from "react";

/**
 * "Switch off membership", a small word at the foot of the Membership row, and the box that asks first (the founder,
 * 30 December 2026: switching off "should be tucked away a bit and not so inviting", with a box that asks).
 *
 * The box stands in the middle of the screen with the page greyed out behind it, as the question before "Unlink"
 * does (./unlink-button.tsx). Everywhere else a box opens right at what was pressed (plans/172-no-centre-pop-ups.md);
 * the founder chose the middle for this question too (31 December 2026, from two pictures: "I like Picture B"),
 * because switching off is something we do not invite. These two are the only ones.
 *
 * The box says what switching off does, with its numbers. "Not now" stands first, and "Switch off" stays a small
 * underlined word: a step that takes something away is never the big button. Only the box's own "Switch off" sends
 * the form the word stands in; the word itself sends nothing, so a press before the scripts have loaded is lost and
 * not a switching off without the question. For the first half second it does nothing: the second press of a double
 * click is not a "yes". The Escape key and a press beside the box switch nothing off.
 */
const TOO_SOON_MS = 500;

export function SwitchOffButton({ label, sure }: { label: string; sure: { title: string; lines: string[]; yes: string; no: string } }) {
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
        className="text-xs underline underline-offset-2 opacity-60"
        style={{ minHeight: 0, minWidth: 0 }}
        data-membership-switch-off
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
        data-switch-off-sure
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
            data-switch-off-yes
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
