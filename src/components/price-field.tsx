"use client";

import { type ReactNode, useId, useState, useSyncExternalStore } from "react";
import { moneyMark } from "@/lib/home/money";
import { TWO_WORD_BAR } from "./two-word-bar";

export type PriceFieldChoice = { value: string; label: string };

const never = () => () => {};

/**
 * A host's price per 15 minutes, with the money it is in (plans/182-a-hosts-own-currency.md, part 4). Where she
 * has the choice, one small bar with two words stands at the field, "A$ | US$": her own country's money and US
 * dollars. The label and the field's lowest and highest amount follow the word she picked. Without a choice
 * there is no bar, nothing about a money is sent, and the field is the one it always was.
 *
 * Inside the field, before the number, stands the mark of the money that is picked: "$", "A$" (the founder, 28
 * December 2026). It follows the bar. A screen reader does not read it: the label names the money.
 *
 * The bar is drawn only once the page's script runs: without it the label, the limits and the notes could not
 * follow a press, so nothing about a money is sent and her price stays in the money it is in (US dollars for
 * someone who applies). `children`: what the page says under the field about her saved price (her fee, her own top
 * price); it is taken away while another money than the saved one is picked, because it would be said of the
 * wrong money.
 *
 * Every word comes from the page, in the reader's language; the two marks are the same in every language. Which
 * moneys she may choose is the server's (profiles/price-currency.ts), and it checks it again when she saves.
 */
export function PriceField({
  labels,
  choices,
  currency,
  price,
  limits,
  className,
  onCurrency,
  children,
}: {
  /** The field's label by money: "Price per 15 minutes, in US dollars (at least $1)". */
  labels: Record<string, string>;
  /** The two words of the bar, her own money first; empty when she has no choice. */
  choices: readonly PriceFieldChoice[];
  /** The money the field starts in; with `onCurrency`, the money it is in (the page keeps it, and changes it with her country). */
  currency: string;
  price: string;
  /** The lowest and the highest price by money, in whole units. */
  limits: Record<string, { min: number; max: number }>;
  className?: string;
  onCurrency?: (currency: string) => void;
  children?: ReactNode;
}) {
  const id = useId();
  const scripted = useSyncExternalStore(never, () => true, () => false);
  const [own, setOwn] = useState(currency);
  const picked = onCurrency ? currency : own;
  const within = limits[picked] ?? limits[currency];
  const mark = moneyMark(picked);
  return (
    <div className="block text-sm" data-price-field={picked}>
      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <label id={`${id}-label`} htmlFor={id}>
          {labels[picked] ?? labels[currency]}
        </label>
        {scripted && choices.length > 1 && (
          <span role="radiogroup" aria-labelledby={`${id}-label`} className={TWO_WORD_BAR.bar} data-price-currency={picked}>
            {choices.map((one, index) => (
              <label key={one.value} className={`${TWO_WORD_BAR.half(picked === one.value, index === 1)} cursor-pointer has-focus-visible:outline-2`}>
                <input
                  type="radio"
                  name="priceCurrency"
                  value={one.value}
                  checked={picked === one.value}
                  onChange={() => {
                    setOwn(one.value);
                    onCurrency?.(one.value);
                  }}
                  className="sr-only"
                />
                {one.label}
              </label>
            ))}
          </span>
        )}
      </span>
      {/* The field's own space above it moves to the line around it, so the mark stands at the middle of the field. (Left, not "start": an amount is written left to right in every language.) */}
      <span className="relative mt-1 block">
        <span aria-hidden dir="ltr" className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-base text-[#57534e]" data-price-mark>
          {mark}
        </span>
        <input id={id} dir="ltr" name="price" type="number" inputMode="decimal" min={within?.min} max={within?.max} step="0.01" defaultValue={price} required className={`${className ?? ""} mt-0!`} style={{ paddingLeft: `calc(${mark.length}ch + 1.5rem)` }} />
      </span>
      {onCurrency || own === currency ? children : null}
    </div>
  );
}
