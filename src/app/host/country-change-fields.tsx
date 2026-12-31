"use client";

import { useState } from "react";
import { PriceField } from "@/components/price-field";
import { feeLineTyped, type FeeLine } from "@/lib/home/fee-line";
import type { PriceBoxLines } from "@/lib/home/price-box";
import { CountryField } from "./country-field";

/**
 * The country list of the two small forms where a host changes her country or starts a move, and one field more
 * under it (plans/182-a-hosts-own-currency.md, part 11): when she picks a country that cannot be paid in the money
 * of her price, her price in US dollars is asked there, with the label the profile form has for it. Tom's price is
 * in Australian dollars and he picks the United Kingdom. No bar and no sentence. For a price in US dollars
 * `price.countries` is empty and the form is the one it always was.
 *
 * Which countries ask for it is the server's (profiles/price-currency.ts, `movePriceField`), and it checks the
 * price again when she sends the form. Every word comes from the page, in the reader's language.
 */
export function CountryChangeFields({
  label,
  choose,
  countries,
  fees,
  feeLines,
  priceNow,
  price,
  className,
}: {
  /** The words above the list. */
  label: string;
  choose: string;
  countries: readonly { code: string; name: string }[];
  /** Under the list, for a country where her price will be in US dollars: the currency she is paid in. */
  fees: Record<string, string>;
  /** The one line that says what she gets of her price in the country she picks, and the two cuts, by country. */
  feeLines: Record<string, FeeLine>;
  /** Her price as it stands, in the money it is in: the line is worked out for it where no new price is asked. */
  priceNow: string;
  /** The countries that ask for a new price, the money each of them brings (plans/189), the field's label by money and its limits. */
  price: { countries: readonly string[]; currency: string; byCountry: Record<string, string>; labels: Record<string, string>; limits: Record<string, { min: number; max: number }>; box: PriceBoxLines };
  className: string;
}) {
  const [picked, setPicked] = useState("");
  const line = Object.hasOwn(feeLines, picked) ? feeLines[picked] : null;
  return (
    <>
      <label className="block">
        {label}
        {/* The currency she is paid in, for a price in US dollars abroad, is shown as soon as she picks. */}
        <CountryField name="newCountry" choose={choose} countries={countries} start="" fees={fees} className={className} onPick={setPicked} />
      </label>
      {/* A new price is asked: the line follows what she types. None is asked: the line is for the price she has. */}
      {price.countries.includes(picked) ? (
        <PriceField labels={price.labels} currency={price.byCountry[picked] ?? price.currency} price="" limits={price.limits} className={className} sendsMoney={false} feeLine={line} box={price.box} />
      ) : line && feeLineTyped(line, priceNow) ? (
        <span className="block opacity-70" aria-live="polite" data-fee-line={line.currency}>
          {feeLineTyped(line, priceNow)}
        </span>
      ) : null}
    </>
  );
}
