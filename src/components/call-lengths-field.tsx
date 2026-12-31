"use client";

import { useRef, useState } from "react";
import { usePageLanguage } from "@/components/page-language";
import { warm } from "@/components/warm-ui";
import { isLength, LENGTHS_MOST, MAX_LENGTH_MINUTES, MIN_LENGTH_MINUTES } from "@/lib/booking/rules";
import { moneyText } from "@/lib/format";
import type { HoursWords } from "@/lib/home/hours-words";
import { type LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { bookedTotalCents } from "@/lib/payments/pricing";

/**
 * A host's call lengths (plans/146-three-typed-call-lengths.md), in "My choices" on her hours page and on "My
 * price" when she starts out (plans/198-call-lengths-on-my-price.md): one to three rows, each a
 * number box for the minutes (the browser's own, with its up and down arrows), the word "minutes", the price of
 * such a call as she types, and a × that takes the row away: "[15] minutes … $25.00", the way a customer reads the
 * same row when booking (plans/194, part 3). No headings over the rows: the word and the amount say what they are.
 * The word and the amount share the room between the box and the ×: on a narrow phone with a long amount
 * ("CZK 2,400.00") the amount goes under the word, whole, and is never broken into pieces. "+ Add call length" stands
 * under the rows while there are fewer than three.
 *
 * The look is the one the founder chose from pictures (31 December 2026, plans/198): a box as wide as three digits
 * with the number in its middle, a plain × with no line around it (still 44 by 44 to press), and "+ Add call
 * length" as underlined words.
 *
 * Every box is sent as "length"; an empty one is no length. The browser's number box refuses a number outside 5 to
 * 360 before the form is sent, and the server checks the same again (src/lib/booking/calendar.ts).
 * `pricePer15Cents` is null while there is no price to count with: no price is shown then.
 *
 * `typed`: what the boxes start with where the page kept what she typed (the form of `/start`); otherwise her
 * `saved` lengths. `onRows`: told what the boxes hold after every change of them, also a row added or taken away,
 * which no field of the form reports by itself.
 *
 * `words`: the part's own words from the area "hours", and `lengths` the area "lengths", both as the page says them
 * to its reader (plans/171, part 3, piece 3l): a length in words is written here, as she types.
 */
export function CallLengthsField({
  saved,
  typed,
  onRows,
  pricePer15Cents,
  currency,
  className,
  words,
  lengths,
}: {
  saved: readonly number[];
  typed?: readonly string[];
  onRows?: (typed: string[]) => void;
  pricePer15Cents: number | null;
  /** The money of her price (plans/182, part 5); US dollars when left out. */
  currency?: string;
  className: string;
  words: Pick<HoursWords, "lengthsLabel" | "lengthsMinutes" | "lengthsMinutesWord" | "addLength" | "removeLength">;
  lengths: typeof LENGTH_WORDS;
}) {
  const language = usePageLanguage();
  // (A key per row, so that taking one away never moves what she typed from one box into another.)
  const [rows, setRows] = useState(() => (typed ?? saved.map(String)).map((text, index) => ({ key: index, typed: text })));
  const nextKey = useRef(rows.length);
  const added = useRef<number | null>(null);
  const put = (next: { key: number; typed: string }[]) => {
    setRows(next);
    onRows?.(next.map((row) => row.typed));
  };
  const add = () => {
    const key = nextKey.current++;
    added.current = key;
    put([...rows, { key, typed: "" }]);
  };
  return (
    <fieldset>
      <legend>{words.lengthsLabel}</legend>
      <div className="mt-1 grid grid-cols-[4.5rem_minmax(0,1fr)_2.75rem] items-center gap-x-3 gap-y-1.5" data-call-lengths>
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
                onChange={(event) => {
                  const text = event.currentTarget.value;
                  put(rows.map((one) => (one.key === row.key ? { ...one, typed: text } : one)));
                }}
                // (Three digits wide, the number in its middle, whatever room the page's own fields keep at their sides.)
                className={`${className} w-full px-1! text-center`}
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
                <button type="button" aria-label={words.removeLength} onClick={() => put(rows.filter((one) => one.key !== row.key))} className={`${warm.bare} flex h-11 w-11 items-center justify-center text-lg leading-none`} data-call-length-remove>
                  ×
                </button>
              ) : (
                <span />
              )}
              {/* Over 1 hour, the length in words, so that she can check what she typed: "135" is "2 hours 15 minutes". (Not under 60: nobody needs "1 hour" there; the founder, 31 December 2026.) */}
              {good && minutes > 60 ? <span className="col-span-3 -mt-0.5 opacity-70">{lengthSaid(lengths, minutes, language)}</span> : null}
            </div>
          );
        })}
      </div>
      {rows.length < LENGTHS_MOST ? (
        <button type="button" onClick={add} className={`${warm.bare} mt-1 underline underline-offset-4`} data-call-length-add>
          + {words.addLength}
        </button>
      ) : null}
    </fieldset>
  );
}
