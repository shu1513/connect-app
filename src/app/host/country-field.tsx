"use client";

import { useState } from "react";

/**
 * "Where are you based?" on the sign-up form. A plain list, and one thing more: when the country that is picked
 * has a fee of its own (the six countries of plans/78, part 6), that fee is shown at once under the list, with an
 * example in cents, so nobody applies from there without having read it (the founder's point of 4 December 2026).
 * For every country abroad it also names the currency she is paid in.
 * The sentences come from the server (profiles/currency-words.ts, `signUpCountryNotes`); nothing is worked out here.
 */
export function CountryField({ countries, start, fees, className }: { countries: readonly { code: string; name: string }[]; start: string; fees: Record<string, string>; className: string }) {
  const [picked, setPicked] = useState(start);
  return (
    <>
      <select name="country" required value={picked} onChange={(event) => setPicked(event.target.value)} className={className}>
        <option value="" disabled>
          Choose your country
        </option>
        {countries.map((country) => (
          <option key={country.code} value={country.code}>
            {country.name}
          </option>
        ))}
      </select>
      {fees[picked] ? (
        <span className="mt-1 block rounded border border-amber-500 p-2" role="status" data-country-fee={picked}>
          {fees[picked]}
        </span>
      ) : null}
    </>
  );
}
