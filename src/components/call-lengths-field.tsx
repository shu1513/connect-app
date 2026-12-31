"use client";

import { useRef, useState } from "react";
import { usePageLanguage } from "@/components/page-language";
import { isLength, LENGTHS_MOST, MAX_LENGTH_MINUTES, MIN_LENGTH_MINUTES } from "@/lib/booking/rules";
import { moneyText } from "@/lib/format";
import type { HoursWords } from "@/lib/home/hours-words";
import { type LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { bookedTotalCents } from "@/lib/payments/pricing";

/**
 * A host's call lengths in "My choices" (plans/146-three-typed-call-lengths.md): one to three rows, each a
 * number box for the minutes (the browser's own, with its up and down arrows), the word "minutes", the price of
 * such a call as she types, and a × that takes the row away: "[15] minutes … $25.00", the way a customer reads the
 * same row when booking (plans/194, part 3). No headings over the rows: the word and the amount say what they are.
 * The word and the amount share the room between the box and the ×: on a narrow phone with a long amount
 * ("CZK 2,400.00") the amount goes under the word, whole, and is never broken into pieces. "Add length" stands under the rows while there are fewer than three.
 *
 * Every box is sent as "length"; an empty one is no length. The browser's number box refuses a number outside 5 to
 * 360 before the form is sent, and the server checks the same again (src/lib/booking/calendar.ts).
 * `pricePer15Cents` is null for someone with no host page yet: no price is shown then.
 *
 * `words`: the part's own words from the area "hours", and `lengths` the area "lengths", both as the page says them
 * to its reader (plans/171, part 3, piece 3l): a length in words is written here, as she types.
 */
export function CallLengthsField({
  saved,
  pricePer15Cents,
  currency,
  className,
  words,
  lengths,
}: {
  saved: readonly number[];
  pricePer15Cents: number | null;
  /** The money of her price (plans/182, part 5); US dollars when left out. */
  currency?: string;
  className: string;
  words: Pick<HoursWords, "lengthsLabel" | "lengthsMinutes" | "lengthsMinutesWord" | "addLength" | "removeLength">;
  lengths: typeof LENGTH_WORDS;
}) {
  const language = usePageLanguage();
  // (A key per row, so that taking one away never moves what she typed from one box into another.)
  const [rows, setRows] = useState(() => saved.map((minutes, index) => ({ key: index, typed: String(minutes) })));
  const nextKey = useRef(saved.length);
  const added = useRef<number | null>(null);
  const change = (key: number, typed: string) => setRows((now) => now.map((row) => (row.key === key ? { ...row, typed } : row)));
  const add = () => {
    // (The key is taken here, not inside the update: React may run an update twice, and the new box must have the key the cursor is waiting for.)
    const key = nextKey.current++;
    added.current = key;
    setRows((now) => [...now, { key, typed: "" }]);
  };
  return (
    <fieldset>
      <legend>{words.lengthsLabel}</legend>
      <div className="mt-1 grid grid-cols-[5.5rem_minmax(0,1fr)_2.75rem] items-center gap-x-3 gap-y-1" data-call-lengths>
        {rows.map((row) => {
          const minutes = row.typed.trim() === "" ? null : Number(row.typed);
          const good = isLength(minutes);
          return (
            <div key={row.key} className="contents" data-call-length>
              <input
                type="number"
                name="length"
                inputMode="numeric"
                min={MIN_LENGTH_MINUTES}
                max={MAX_LENGTH_MINUTES}
                step={1}
                dir="ltr"
                value={row.typed}
                aria-label={words.lengthsMinutes}
                // The cursor goes into a box she has just added.
                ref={(box) => {
                  if (box && added.current === row.key) {
                    added.current = null;
                    box.focus();
                  }
                }}
                onChange={(event) => change(row.key, event.currentTarget.value)}
                className={`${className} w-full`}
              />
              <div className="flex flex-wrap items-center gap-x-3">
                {/* Hidden from a screen reader: the box is already read out as "Minutes". */}
                <span aria-hidden data-call-length-word>
                  {words.lengthsMinutesWord}
                </span>
                <span className="ms-auto whitespace-nowrap" data-call-length-price>
                  {good && pricePer15Cents !== null ? moneyText(bookedTotalCents(pricePer15Cents, minutes * 60), currency) : ""}
                </span>
              </div>
              {rows.length > 1 ? (
                <button type="button" aria-label={words.removeLength} onClick={() => setRows((now) => now.filter((one) => one.key !== row.key))} className="flex h-11 w-11 items-center justify-center rounded border border-neutral-400 text-lg leading-none">
                  ×
                </button>
              ) : (
                <span />
              )}
              {/* From 1 hour on, the length in words, so that she can check what she typed: "135" is "2 hours 15 minutes". */}
              {good && minutes >= 60 ? <span className="col-span-3 -mt-0.5 opacity-70">{lengthSaid(lengths, minutes, language)}</span> : null}
            </div>
          );
        })}
      </div>
      {rows.length < LENGTHS_MOST ? (
        <button type="button" onClick={add} className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
          + {words.addLength}
        </button>
      ) : null}
    </fieldset>
  );
}
