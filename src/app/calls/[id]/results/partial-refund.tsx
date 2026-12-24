"use client";

import { useRef, useState } from "react";

/**
 * "Partial refund: [amount] US dollars" in the host's answer to a refund request (the founder, 24 December 2026):
 * she types how much goes back, and nothing is said about 50 cents unless it matters. A red line appears only when
 * what she typed would leave less than a card can be charged. The step itself checks the amount again when it is sent.
 */
export function PartialRefund({ paymentId, label, fieldLabel, unit, mostCents, over }: { paymentId: string; label: string; fieldLabel: string; unit: string; mostCents: number; over: string }) {
  const [typed, setTyped] = useState("");
  const radio = useRef<HTMLInputElement>(null);
  const cents = typed.trim() === "" ? null : Math.round(Number(typed) * 100);
  const tooMuch = cents !== null && Number.isFinite(cents) && cents > mostCents;
  return (
    <>
      <label className="mt-1 flex flex-wrap items-center gap-2">
        <input ref={radio} type="radio" name={`choice:${paymentId}`} value="less" /> {label}
        <input
          name={`refund:${paymentId}`}
          type="number"
          min={0.01}
          step="0.01"
          value={typed}
          // An amount typed is the choice made: the round button beside it is ticked.
          onChange={(event) => {
            setTyped(event.target.value);
            if (radio.current && event.target.value !== "") radio.current.checked = true;
          }}
          aria-label={fieldLabel}
          aria-invalid={tooMuch}
          className="w-28 rounded border border-neutral-400 bg-transparent px-2 py-1"
        />
        {unit}
      </label>
      {tooMuch && (
        <p className="mt-1 text-red-700" role="alert" data-refund-over>
          {over}
        </p>
      )}
    </>
  );
}
