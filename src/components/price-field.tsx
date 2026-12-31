"use client";

import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { feeLineTyped, typedPer15Cents, type FeeLine } from "@/lib/home/fee-line";
import { moneyMark } from "@/lib/home/money";
import { priceBoxRead, type PriceBoxLines } from "@/lib/home/price-box";

/**
 * A host's price per hour, in the money it is in (plans/182-a-hosts-own-currency.md, part 4; per hour since
 * plans/194, part 2: what is stored is still the price for 15 minutes, a quarter of it). She is never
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
 * `box`: the sentences of what stands under the field while she types (home/price-box.ts): "$1.67 per minute",
 * "Taken as $100.00 per hour." for a price that cannot be divided by four, or ONE red line in place of everything
 * under the field when the price is too low or too high. The label names no lowest price (the founder, 30 December
 * 2026).
 *
 * `feeLine`: the ONE line under the field that says what she gets of a 1-hour call at the price she typed and the
 * two cuts that explain it (home/fee-line.ts). It stands only while a price stands in the
 * field, and follows it as she types (the founder, 29 December 2026: "this whole description shouldn't even appear
 * if nothing was in the money amount box").
 *
 * `between`: what stands between the per-minute line and the fee line, drawn from the price she is typing: her call
 * lengths on "My price" when she starts out, each with the price of such a call (plans/198-call-lengths-on-my-price.md).
 * It is handed the price for 15 minutes as it would be saved, or null while the field holds no price that can be.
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
  feeLine,
  box,
  topNote,
  between,
  children,
}: {
  /** The field's label by money: "Price per hour, in US dollars". */
  labels: Record<string, string>;
  /** The money the field is in. */
  currency: string;
  price: string;
  /** The lowest and the highest price per hour by money, in whole units. */
  limits: Record<string, { min: number; max: number }>;
  className?: string;
  /** False where the form's step takes no money with the price (a change of country always asks for US dollars). */
  sendsMoney?: boolean;
  /** The sentence and the numbers of the country's fee, for the line under the field; none where the page shows no such line. */
  feeLine?: FeeLine | null;
  /** The sentences under the field, each with the blank {amount}. */
  box: PriceBoxLines;
  /** Only for a host the founder gave a higher top price than everyone's (plans/48): the sentence that says it. Not drawn while the red line says the very same. */
  topNote?: string;
  between?: (pricePer15Cents: number | null) => ReactNode;
  children?: ReactNode;
}) {
  const id = useId();
  const within = limits[currency];
  const mark = moneyMark(currency);
  return (
    <div className="block text-sm" data-price-field={currency}>
      <label htmlFor={id}>{labels[currency]}</label>
      {sendsMoney && <input type="hidden" name="priceCurrency" value={currency} />}
      {/* (Drawn anew for another money, with the price the page gives for it: a number typed in one money is never left standing under another. What was typed is forgotten with it, so the line under the field never speaks of a number that is gone.) */}
      <Amount key={currency} id={id} currency={currency} mark={mark} price={price} limits={within} className={className} feeLine={feeLine ?? null} box={box} topNote={topNote} between={between} />
      {children}
    </div>
  );
}

/**
 * The field itself, with the money's mark inside it, and the line under it, which follows what is typed. One of
 * these lives per money (its key), so what was typed in one money is gone when the field is drawn anew for another.
 */
function Amount({ id, currency, mark, price, limits, className, feeLine, box, topNote, between }: { id: string; currency: string; mark: string; price: string; limits?: { min: number; max: number }; className?: string; feeLine: FeeLine | null; box: PriceBoxLines; topNote?: string; between?: (pricePer15Cents: number | null) => ReactNode }) {
  const [typed, setTyped] = useState(price);
  const read = priceBoxRead(box, typed, currency, limits);
  // A price that is too low or too high has the red line alone under the field.
  const line = read.red ? null : feeLineTyped(feeLine, typed);
  const redId = `${id}-red`;
  // The browser holds the form back for exactly the prices the red line names, and says the red line's own sentence.
  // (Not with the field's own "min" and "max": they would judge the price as typed, and hold back $3.99, which is
  // taken as $4.00 and is fine.)
  useEffect(() => {
    field.current?.setCustomValidity(read.red ?? "");
  }, [read.red]);
  // A form that is reset puts this field back to the price it opened with (React does so after a form's action), and
  // nothing is typed then: the line is read from the field again once the reset is done.
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = field.current?.form;
    if (!form) return;
    const back = () => window.setTimeout(() => setTyped(field.current?.value ?? ""), 0);
    form.addEventListener("reset", back);
    return () => form.removeEventListener("reset", back);
  }, []);
  return (
    <>
      {/* The field's own space above it moves to the line around it, so the mark stands at the middle of the field. (Left, not "start": an amount is written left to right in every language.) */}
      <span className="relative mt-1 block">
        <span aria-hidden dir="ltr" className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-base text-[#57534e]" data-price-mark>
          {mark}
        </span>
        <input ref={field} id={id} dir="ltr" name="price" type="number" inputMode="decimal" min={0} step="0.01" aria-invalid={read.red ? true : undefined} aria-describedby={read.red ? redId : undefined} defaultValue={price} required onChange={(event) => setTyped(event.target.value)} className={`${className ?? ""} mt-0!`} style={{ paddingLeft: `calc(${mark.length}ch + 1.5rem)` }} />
      </span>
      {read.red ? (
        <span id={redId} role="alert" className="mt-1 block text-red-700" data-price-red>
          {read.red}
        </span>
      ) : null}
      {read.perMinute ? (
        <span className="mt-1 block" data-price-per-minute>
          {read.perMinute}
        </span>
      ) : null}
      {read.takenAs ? (
        <span className="mt-1 block opacity-70" aria-live="polite" data-price-taken-as>
          {read.takenAs}
        </span>
      ) : null}
      {between ? <div className="mt-4">{between(read.red ? null : typedPer15Cents(typed))}</div> : null}
      {line ? (
        <span className={`${between ? "mt-4" : "mt-1"} block opacity-70`} aria-live="polite" data-fee-line={currency}>
          {line}
        </span>
      ) : null}
      {topNote && topNote !== read.red ? (
        <span className="mt-1 block text-sm" data-top-price>
          {topNote}
        </span>
      ) : null}
    </>
  );
}
