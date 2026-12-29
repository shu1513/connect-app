"use client";

import type { ReactNode } from "react";
import { useId } from "react";
import { moneyMark } from "@/lib/home/money";

/**
 * A host's price per 15 minutes, in the money it is in (plans/182-a-hosts-own-currency.md, part 4). She is never
 * asked for a money (the founder, 28 December 2026: "do native currency only", "no button anywhere"): the page
 * says which one the field is in, the money of her country where the plan has reached it and US dollars
 * otherwise. The label, the mark inside the field and the lowest and highest amount follow it.
 *
 * Inside the field, before the number, stands the mark of that money: "$", "A$" (the founder, 28 December 2026).
 * A screen reader does not read it: the label names the money.
 *
 * The money the field shows is sent with the price (`priceCurrency`), so that the step that saves it never reads
 * a number in another money than she saw: it refuses a form whose money is not the one it would save. When the
 * money changes on the page (another country picked while she applies), the field is drawn anew with the price
 * the page gives for that money, which is none: what she typed in dollars does not become Australian dollars.
 * `children`: what the page says under the field about her saved price (her fee, her own top price).
 *
 * Every word comes from the page, in the reader's language. Which money it is, is the server's
 * (profiles/price-currency.ts), and it checks it again when she saves.
 */
export function PriceField({
  labels,
  currency,
  price,
  limits,
  className,
  sendsMoney = true,
  children,
}: {
  /** The field's label by money: "Price per 15 minutes, in US dollars (at least $1)". */
  labels: Record<string, string>;
  /** The money the field is in. */
  currency: string;
  price: string;
  /** The lowest and the highest price by money, in whole units. */
  limits: Record<string, { min: number; max: number }>;
  className?: string;
  /** False where the form's step takes no money with the price (a change of country always asks for US dollars). */
  sendsMoney?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  const within = limits[currency];
  const mark = moneyMark(currency);
  return (
    <div className="block text-sm" data-price-field={currency}>
      <label htmlFor={id}>{labels[currency]}</label>
      {sendsMoney && <input type="hidden" name="priceCurrency" value={currency} />}
      {/* The field's own space above it moves to the line around it, so the mark stands at the middle of the field. (Left, not "start": an amount is written left to right in every language.) */}
      <span className="relative mt-1 block">
        <span aria-hidden dir="ltr" className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-base text-[#57534e]" data-price-mark>
          {mark}
        </span>
        {/* (Drawn anew for another money, with the price the page gives for it: a number typed in one money is never left standing under another.) */}
        <input key={currency} id={id} dir="ltr" name="price" type="number" inputMode="decimal" min={within?.min} max={within?.max} step="0.01" defaultValue={price} required className={`${className ?? ""} mt-0!`} style={{ paddingLeft: `calc(${mark.length}ch + 1.5rem)` }} />
      </span>
      {children}
    </div>
  );
}
