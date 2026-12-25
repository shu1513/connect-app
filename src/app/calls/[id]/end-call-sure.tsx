"use client";

import { useId, useRef } from "react";
import { POP_LOOK, closeBeside, pressBegan, showAt } from "@/components/pop-at";
import type { RoomWords } from "@/lib/home/room-words";

/**
 * "End call" on the check screen of a call now, and the box that asks first (the founder, 20 December 2026: the
 * button stands beside "Join call", and a slip of the finger would end the call for both). The red button inside
 * the call stays one press, as hanging up a phone is.
 *
 * The browser's own dialog, as the box before a membership is ended is (src/app/host/end-member-button.tsx): the
 * page behind is not greyed out (a little box right at the button: `showAt`, plans/172), the Escape key ends nothing, and the box's own "End call" does nothing for its first half
 * second, so the second press of a double click is not a "yes".
 */
const TOO_SOON_MS = 500;

export function EndCallSure({ disabled, words, onYes }: { disabled: boolean; /** The room's sentences in the reader's language (plans/171, piece 2l). */ words: Pick<RoomWords, "endCall" | "endSureTitle" | "endSureNo">; onYes: () => void }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const openedAt = useRef(0);
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        className="mt-4 rounded border border-current px-4 py-2 text-sm font-medium"
        data-end-call
        onClick={(event) => {
          if (!box.current) return;
          if (!box.current.open) {
            showAt(box.current, event.currentTarget);
            openedAt.current = performance.now();
          }
          title.current?.focus();
        }}
      >
        {words.endCall}
      </button>
      <dialog
        ref={box}
        aria-labelledby={`${id}-title`}
        onPointerDown={pressBegan} onClick={closeBeside} className={`${POP_LOOK} w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-stone-300 bg-white p-5 text-start text-base text-stone-900 shadow-2xl`}
        data-end-call-sure
      >
        <h2 id={`${id}-title`} ref={title} tabIndex={-1} className="text-lg font-bold outline-none">
          {words.endSureTitle}
        </h2>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            className="min-h-11 rounded bg-red-600 px-5 py-2 font-medium text-white"
            data-end-call-yes
            onClick={() => {
              if (performance.now() - openedAt.current < TOO_SOON_MS) return;
              box.current?.close();
              onYes();
            }}
          >
            {/* The box's "yes" is the button's own name. */}
            {words.endCall}
          </button>
          <button type="button" className="min-h-11 rounded border border-stone-300 px-5 py-2 font-medium" onClick={() => box.current?.close()}>
            {words.endSureNo}
          </button>
        </div>
      </dialog>
    </>
  );
}
