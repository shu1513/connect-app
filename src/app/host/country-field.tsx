"use client";

import { useState } from "react";

/**
 * "Which country are you in?" on the sign-up form. A plain list, and one thing more: when the country that is
 * picked is abroad and her price is in US dollars there (Hungary and Japan today), ONE quiet line under the list
 * names the currency she is paid in. Her fee is not here: it is the one line under her price, once she has typed
 * one (components/price-field.tsx; the founder, 29 December 2026).
 * The sentences come from the server (profiles/currency-words.ts, `signUpCountryNotes`); nothing is worked out here.
 *
 * The same list is used where a host changes her country or starts a move (plans/83; `name` and `choose` are the
 * field's name and its first line there), so nobody changes into one of the six without having read its fee either.
 *
 * `choose` and the countries' names come from the page, in the reader's language (plans/171, piece 3d): nothing a
 * person reads is written here.
 */
export function CountryField({ countries, start, fees, className, name = "country", choose, onPick }: { countries: readonly { code: string; name: string }[]; start: string; fees: Record<string, string>; className: string; name?: string; choose: string; /** Told which country was picked: the money of her price follows it on the sign-up form (plans/182). */ onPick?: (code: string) => void }) {
  const [picked, setPicked] = useState(start);
  return (
    <>
      <select name={name} required value={picked} onChange={(event) => {
          setPicked(event.target.value);
          onPick?.(event.target.value);
        }} className={className}>
        <option value="" disabled>
          {choose}
        </option>
        {countries.map((country) => (
          <option key={country.code} value={country.code}>
            {country.name}
          </option>
        ))}
      </select>
      {fees[picked] ? (
        // (Read out when it appears, as a status is; not `role="status"`, which the sign-up pages draw as a notice box: one quiet line.)
        <span className="mt-1 block opacity-70" aria-live="polite" data-country-fee={picked}>
          {fees[picked]}
        </span>
      ) : null}
    </>
  );
}
