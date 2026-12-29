"use client";

import { useState } from "react";
import { PriceField } from "@/components/price-field";
import type { CountryNote } from "@/lib/payments/fee-parts";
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
  price,
  className,
}: {
  /** The words above the list. */
  label: string;
  choose: string;
  countries: readonly { code: string; name: string }[];
  fees: Record<string, CountryNote>;
  /** The countries that ask for a new price, the money each of them brings (plans/189), the field's label by money and its limits. */
  price: { countries: readonly string[]; currency: string; byCountry: Record<string, string>; labels: Record<string, string>; limits: Record<string, { min: number; max: number }> };
  className: string;
}) {
  const [picked, setPicked] = useState("");
  return (
    <>
      <label className="block">
        {label}
        {/* The fee of one of the six countries, and the currency she is paid in, are shown as soon as she picks. */}
        <CountryField name="newCountry" choose={choose} countries={countries} start="" fees={fees} className={className} onPick={setPicked} />
      </label>
      {price.countries.includes(picked) && <PriceField labels={price.labels} currency={price.byCountry[picked] ?? price.currency} price="" limits={price.limits} className={className} sendsMoney={false} />}
    </>
  );
}
