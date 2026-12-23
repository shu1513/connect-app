"use client";

import { useId, useRef } from "react";

/**
 * The small "i" in a circle at the end of the line over the graph (plans/161-post-results.md, part 6; the founder,
 * 23 December 2026): a press opens a box that says in three short lines what "talked", "earned" and "a month"
 * count. The browser's own dialog: the Escape key, the X and a press beside the box close it, and the keyboard
 * goes back to the "i".
 */
export function InsightsAbout({ label, title, lines }: { label: string; title: string; lines: ReadonlyArray<string> }) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <>
      {/* The round mark is small; the button around it is a finger wide, and takes no room of the line's own. */}
      <button type="button" onClick={() => box.current?.showModal()} aria-label={label} aria-haspopup="dialog" className="-my-3 inline-flex size-11 shrink-0 items-center justify-center" data-insights-about>
        <span aria-hidden className="inline-flex size-[18px] items-center justify-center rounded-full border border-[#57534e] font-serif text-xs leading-none font-bold text-[#57534e] italic">
          i
        </span>
      </button>
      <dialog
        ref={box}
        aria-labelledby={id}
        // A press beside the box: on the dimmed page, which is the dialog's own backdrop.
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-0 text-left text-base font-normal text-stone-900 shadow-2xl backdrop:bg-black/50"
        data-insights-about-box
      >
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id={id} className="pt-2 text-lg font-bold">
              {title}
            </h2>
            <button type="button" onClick={() => box.current?.close()} aria-label="Close" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4]">
              ✕
            </button>
          </div>
          {lines.map((line) => (
            <p key={line} className="mt-3 text-sm whitespace-normal">
              {line}
            </p>
          ))}
        </div>
      </dialog>
    </>
  );
}
