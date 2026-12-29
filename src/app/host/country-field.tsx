"use client";

import { useState } from "react";
import type { CountryNote } from "@/lib/payments/fee-parts";

/**
 * "Where are you based?" on the sign-up form. A plain list, and one thing more: when the country that is picked
 * has a fee of its own (plans/78, part 6; every country abroad but Hungary since plans/189), ONE short line under the
 * list says at once what she gets of a call there, and a fold under it keeps the rest, a line each: her fee, the
 * cards that cost more, the payout fee, and the currency she is paid in. Until 29 December 2026 all of it stood there
 * as one paragraph (the founder: "way to long … no human should go through the torture to read through all that
 * text"). A country that only has its currency to name (Hungary) shows that line and no fold.
 * The sentences come from the server (profiles/currency-words.ts, `signUpCountryNotes`); nothing is worked out here.
 *
 * The same list is used where a host changes her country or starts a move (plans/83; `name` and `choose` are the
 * field's name and its first line there), so nobody changes into one of the six without having read its fee either.
 *
 * `choose` and the countries' names come from the page, in the reader's language (plans/171, piece 3d): nothing a
 * person reads is written here.
 */
export function CountryField({ countries, start, fees, className, name = "country", choose, onPick }: { countries: readonly { code: string; name: string }[]; start: string; fees: Record<string, CountryNote>; className: string; name?: string; choose: string; /** Told which country was picked: the money of her price follows it on the sign-up form (plans/182). */ onPick?: (code: string) => void }) {
  const [picked, setPicked] = useState(start);
  const note = Object.hasOwn(fees, picked) ? fees[picked] : undefined;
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
      {note ? (
        // (Read out when it appears, as a status is; not `role="status"`, which the sign-up pages draw as a notice box: one quiet line.)
        <span className="mt-1 block opacity-70" aria-live="polite" data-country-fee={picked}>
          {note.line}
        </span>
      ) : null}
      {/* (Beside the line, not inside what is read out: a fold that opens is not an announcement. Keyed by the country, so it is closed again for the next one.) */}
      {note && note.more.length > 0 ? (
        <details key={picked} className="mt-1 opacity-70" data-country-fee-more={picked}>
          <summary className="cursor-pointer underline underline-offset-2">{note.label}</summary>
          {note.more.map((line) => (
            <span key={line} className="mt-1 block">
              {line}
            </span>
          ))}
        </details>
      ) : null}
    </>
  );
}
