"use client";

import { useSyncExternalStore } from "react";
import { countryOfZone, shownCountry } from "@/lib/profiles/country-guess";

/**
 * A sentence of the page for creators that is not the same in every country (the founder, 28 December 2026: "show
 * what the fee structure is based on where the user is viewing it", "with the USA being the default if we don't
 * know what the country is"): what hosting costs, when the money comes, and the row of countries.
 *
 * Where the reader is, is read from the time zone of their own device ("Europe/Berlin" is Germany), as the country
 * on the sign-up form is guessed (src/lib/profiles/country-guess.ts). It is a guess: someone travelling reads the
 * country they are in. The page sends the sentence for every country a host can apply from, and the browser picks.
 *
 * `fallback`: the sentence for the United States, shown when no country is known, to a browser without scripts,
 * and to whatever reads the page for a search engine. `guess`: the server's own guess (a signed-in person's saved
 * time zone, or the network), used only when the device's time zone names no country of the list (`shownCountry`).
 */
const subscribe = () => () => {};
/** The country of the device's own time zone, as two capital letters; empty when it names none we know. */
const deviceCountry = () => {
  try {
    return countryOfZone(new Intl.DateTimeFormat().resolvedOptions().timeZone) ?? "";
  } catch {
    return "";
  }
};

export function ByCountry({ fallback, byCountry, guess }: { fallback: string; byCountry: Readonly<Record<string, string>>; guess: string }) {
  const device = useSyncExternalStore(subscribe, deviceCountry, () => "");
  const country = shownCountry({ device: device || null, guess: guess || null, has: (code) => Object.hasOwn(byCountry, code) }) ?? "";
  return <span data-by-country={country}>{country ? byCountry[country] : fallback}</span>;
}
