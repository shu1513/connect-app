/**
 * The country shown first when someone applies to host (the founder, 4 December 2026: "the default country they
 * see first in the drop down ... their own country we get from either their browser, their phone, or the
 * network"). Mei in Toronto opens the form and "Canada" is already chosen; she can choose another.
 *
 * It is a guess and only that: it fills the list in, it is never saved by itself, and it is used only for a
 * country hosts can be paid in. Two things are looked at, in this order:
 *
 * 1. Her time zone, as her browser or her phone reported it at sign-up ("America/Toronto" is Canada). It is her
 *    own device's setting, and a VPN does not change it.
 * 2. The country the network says she is connecting from, where the server is told (the hosting service adds
 *    it to the request). Only when the time zone names no country of the list.
 *
 * No database and no network of its own. A wrong guess is hers to correct on the form, and after applying she
 * can change a wrong country herself (country-change.ts).
 */
import { HOME_COUNTRY, isHostCountry } from "./countries";

/** Zones whose whole group is one country. */
const GROUPS: readonly (readonly [string, string])[] = [
  ["America/Indiana/", "US"],
  ["America/Kentucky/", "US"],
  ["America/North_Dakota/", "US"],
  ["Australia/", "AU"],
];

/**
 * Time zones by country, for the countries a host can be based in today and the six that are on their way
 * (plans/78). From the time zone database's own list of zones by country, with the older names browsers still send.
 */
const ZONES: Record<string, readonly string[]> = {
  US: ["America/New_York", "America/Detroit", "America/Chicago", "America/Menominee", "America/Denver", "America/Boise", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "America/Juneau", "America/Sitka", "America/Metlakatla", "America/Yakutat", "America/Nome", "America/Adak", "Pacific/Honolulu", "America/Indianapolis", "America/Louisville", "US/Eastern", "US/Central", "US/Mountain", "US/Pacific", "US/Alaska", "US/Hawaii", "US/Arizona"],
  CA: ["America/Toronto", "America/Montreal", "America/Vancouver", "America/Edmonton", "America/Winnipeg", "America/Halifax", "America/St_Johns", "America/Regina", "America/Swift_Current", "America/Moncton", "America/Glace_Bay", "America/Goose_Bay", "America/Iqaluit", "America/Pangnirtung", "America/Rankin_Inlet", "America/Resolute", "America/Cambridge_Bay", "America/Yellowknife", "America/Inuvik", "America/Whitehorse", "America/Dawson", "America/Dawson_Creek", "America/Fort_Nelson", "America/Creston", "America/Atikokan", "America/Coral_Harbour", "America/Thunder_Bay", "America/Nipigon", "America/Rainy_River", "America/Blanc-Sablon"],
  GB: ["Europe/London", "Europe/Belfast"],
  AT: ["Europe/Vienna"],
  BE: ["Europe/Brussels"],
  BG: ["Europe/Sofia"],
  HR: ["Europe/Zagreb"],
  CY: ["Asia/Nicosia", "Europe/Nicosia", "Asia/Famagusta"],
  CZ: ["Europe/Prague"],
  DK: ["Europe/Copenhagen"],
  EE: ["Europe/Tallinn"],
  FI: ["Europe/Helsinki", "Europe/Mariehamn"],
  FR: ["Europe/Paris"],
  DE: ["Europe/Berlin", "Europe/Busingen"],
  GR: ["Europe/Athens"],
  HU: ["Europe/Budapest"],
  IE: ["Europe/Dublin"],
  IT: ["Europe/Rome"],
  LV: ["Europe/Riga"],
  LI: ["Europe/Vaduz"],
  LT: ["Europe/Vilnius"],
  LU: ["Europe/Luxembourg"],
  MT: ["Europe/Malta"],
  NL: ["Europe/Amsterdam"],
  NO: ["Europe/Oslo"],
  PL: ["Europe/Warsaw"],
  PT: ["Europe/Lisbon", "Atlantic/Madeira", "Atlantic/Azores"],
  RO: ["Europe/Bucharest"],
  SK: ["Europe/Bratislava"],
  SI: ["Europe/Ljubljana"],
  ES: ["Europe/Madrid", "Africa/Ceuta", "Atlantic/Canary"],
  SE: ["Europe/Stockholm"],
  CH: ["Europe/Zurich"],
  AU: ["Antarctica/Macquarie"],
  SG: ["Asia/Singapore"],
  NZ: ["Pacific/Auckland", "Pacific/Chatham"],
  JP: ["Asia/Tokyo"],
  HK: ["Asia/Hong_Kong"],
  GI: ["Europe/Gibraltar"],
};

const BY_ZONE = new Map(Object.entries(ZONES).flatMap(([country, zones]) => zones.map((zone) => [zone, country] as const)));

/** The country a time zone lies in, as two capital letters, when it is one of the countries above. */
export function countryOfZone(zone: string | null | undefined): string | null {
  if (!zone) return null;
  return BY_ZONE.get(zone) ?? GROUPS.find(([start]) => zone.startsWith(start))?.[1] ?? null;
}

/** The headers in which the hosting services we may run on name the visitor's country. */
const NETWORK_HEADERS = ["x-vercel-ip-country", "cf-ipcountry", "cloudfront-viewer-country"] as const;

/** The country the network says a request comes from, as two capital letters, when the server is told. */
export function networkCountry(headers: { get(name: string): string | null }): string | null {
  for (const name of NETWORK_HEADERS) {
    const value = headers.get(name)?.trim().toUpperCase();
    if (value && /^[A-Z]{2}$/.test(value)) return value;
  }
  return null;
}

/** The country to show first on the form, or null when nothing points to a country hosts can be paid in. `sixOpen`: whether the six countries of plans/78 are on the list. */
export function guessHostCountry(input: { timeZone: string | null; network: string | null; sixOpen: boolean }): string | null {
  const fromZone = countryOfZone(input.timeZone);
  if (fromZone && isHostCountry(fromZone, input.sixOpen)) return fromZone;
  return input.network && isHostCountry(input.network, input.sixOpen) ? input.network : null;
}

/**
 * Whose country a sentence that follows the reader's country is shown for (the page for creators, plans/187), or
 * null for the United States' own, which is also what is shown when nothing is known.
 *
 * `device`: the country of the time zone of the reader's own device, when it names one. `guess`: the server's
 * guess, from a saved time zone or the network. `has`: whether there is a sentence for a country. The device is
 * believed first: a device in the United States shows the United States, whatever was saved before. The guess
 * counts only when the device names no country there is a sentence for.
 */
export function shownCountry(input: { device: string | null; guess: string | null; has: (country: string) => boolean }): string | null {
  if (input.device === HOME_COUNTRY) return null;
  if (input.device && input.has(input.device)) return input.device;
  return input.guess && input.guess !== HOME_COUNTRY && input.has(input.guess) ? input.guess : null;
}
