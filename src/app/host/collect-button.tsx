"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * "Collect earnings", asked once more in the box itself (plans/186-collect-on-home.md): the first press turns the
 * button into the question with "Yes, collect" and "Cancel", and only "Yes, collect" sends the form it stands in.
 * A press cannot be undone and takes the payout fee at once, so a slip of the finger must not be a collection:
 * "Yes, collect" can be pressed half a second after the question appears, not before.
 */
export function CollectButton({ label, ask, yes, cancel }: { label: string; ask: string; yes: string; cancel: string }) {
  const [asked, setAsked] = useState<"no" | "wait" | "yes">("no");
  const { pending } = useFormStatus();
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  if (asked === "no")
    return (
      <button
        type="button"
        className="mt-2 rounded bg-blue-600 px-4 py-2 font-medium text-white"
        data-collect
        onClick={() => {
          setAsked("wait");
          // (One wait at a time: "Cancel" and a new press begin the half second again.)
          if (wait.current) clearTimeout(wait.current);
          wait.current = setTimeout(() => setAsked((now) => (now === "wait" ? "yes" : now)), 500);
        }}
      >
        {label}
      </button>
    );
  return (
    <div className="mt-2" data-collect-ask>
      <p className="font-bold">{ask}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="submit" disabled={pending || asked === "wait"} className="rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-60" data-collect-yes>
          {yes}
        </button>
        <button type="button" disabled={pending} className="warm-secondary inline-flex items-center" data-collect-cancel onClick={() => setAsked("no")}>
          {cancel}
        </button>
      </div>
    </div>
  );
}
