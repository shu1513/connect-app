import { describe, expect, it } from "vitest";
import { hostCountries } from "./countries";
import { countryOfZone, guessHostCountry, networkCountry, shownCountry } from "./country-guess";

const headers = (values: Record<string, string>) => ({ get: (name: string) => values[name] ?? null });

describe("the country shown first on the host form", () => {
  it("reads the country from a time zone", () => {
    expect(countryOfZone("America/Toronto")).toBe("CA");
    expect(countryOfZone("America/Los_Angeles")).toBe("US");
    expect(countryOfZone("America/Indiana/Knox")).toBe("US");
    expect(countryOfZone("Europe/London")).toBe("GB");
    expect(countryOfZone("Europe/Berlin")).toBe("DE");
    expect(countryOfZone("Atlantic/Canary")).toBe("ES");
    expect(countryOfZone("Australia/Sydney")).toBe("AU");
  });

  it("knows no country for a zone outside its list, for UTC and for nothing", () => {
    for (const zone of ["Asia/Kolkata", "America/Sao_Paulo", "UTC", "", null, undefined, "not a zone"]) expect(countryOfZone(zone)).toBeNull();
  });

  it("every time zone this computer knows leads to one of the listed countries or to none, and every host country has a zone", () => {
    const found = new Set(Intl.supportedValuesOf("timeZone").map((zone) => countryOfZone(zone)));
    for (const country of hostCountries(true)) expect(found.has(country.code), country.name).toBe(true);
  });

  it("the time zone comes first, the network second", () => {
    expect(guessHostCountry({ timeZone: "America/Toronto", network: "US", sixOpen: true })).toBe("CA");
    expect(guessHostCountry({ timeZone: null, network: "DE", sixOpen: true })).toBe("DE");
    expect(guessHostCountry({ timeZone: "UTC", network: "FR", sixOpen: true })).toBe("FR");
  });

  it("never guesses a country hosts cannot be paid in", () => {
    expect(guessHostCountry({ timeZone: "America/Sao_Paulo", network: "BR", sixOpen: true })).toBeNull();
    expect(guessHostCountry({ timeZone: null, network: null, sixOpen: true })).toBeNull();
  });

  it("guesses one of the six countries of plans/78 only while they are open", () => {
    expect(guessHostCountry({ timeZone: "Australia/Sydney", network: null, sixOpen: true })).toBe("AU");
    expect(guessHostCountry({ timeZone: null, network: "JP", sixOpen: true })).toBe("JP");
    expect(guessHostCountry({ timeZone: "Australia/Sydney", network: null, sixOpen: false })).toBeNull();
    // (Closed: the time zone's country is not on the list, so the network's is looked at next.)
    expect(guessHostCountry({ timeZone: "Asia/Tokyo", network: "US", sixOpen: false })).toBe("US");
  });

  it("reads the network's country from the header a hosting service adds, and from nothing else", () => {
    expect(networkCountry(headers({ "x-vercel-ip-country": "ca" }))).toBe("CA");
    expect(networkCountry(headers({ "cf-ipcountry": "GB" }))).toBe("GB");
    expect(networkCountry(headers({ "cloudfront-viewer-country": " ie " }))).toBe("IE");
    // (Cloudflare says "XX" when it does not know, and "T1" for Tor: neither is a country of the list.)
    expect(guessHostCountry({ timeZone: null, network: networkCountry(headers({ "cf-ipcountry": "XX" })), sixOpen: true })).toBeNull();
    expect(networkCountry(headers({ "cf-ipcountry": "T1" }))).toBeNull();
    expect(networkCountry(headers({ "x-country": "CA" }))).toBeNull();
    expect(networkCountry(headers({}))).toBeNull();
  });
});

describe("whose country a sentence that follows the reader's country is shown for (plans/187)", () => {
  const has = (country: string) => ["DE", "FR", "AU"].includes(country);
  const shown = (device: string | null, guess: string | null) => shownCountry({ device, guess, has });

  it("the device's country, when there is a sentence for it", () => {
    expect(shown("DE", null)).toBe("DE");
    expect(shown("DE", "FR")).toBe("DE");
    expect(shown("AU", "US")).toBe("AU");
  });

  it("a device in the United States shows the United States, whatever was saved before", () => {
    expect(shown("US", "FR")).toBeNull();
    expect(shown("US", null)).toBeNull();
  });

  it("the server's guess only when the device names no country there is a sentence for", () => {
    expect(shown(null, "FR")).toBe("FR");
    // (Japan while the six are closed: on no list, so the guess is asked.)
    expect(shown("JP", "FR")).toBe("FR");
    expect(shown(null, "US")).toBeNull();
    expect(shown(null, "JP")).toBeNull();
  });

  it("nothing known: the United States", () => {
    expect(shown(null, null)).toBeNull();
  });
});
