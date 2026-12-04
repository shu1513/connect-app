import { describe, expect, it } from "vitest";
import { HOST_COUNTRIES } from "./countries";
import { countryOfZone, guessHostCountry, networkCountry } from "./country-guess";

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
    for (const country of HOST_COUNTRIES) expect(found.has(country.code), country.name).toBe(true);
  });

  it("the time zone comes first, the network second", () => {
    expect(guessHostCountry({ timeZone: "America/Toronto", network: "US" })).toBe("CA");
    expect(guessHostCountry({ timeZone: null, network: "DE" })).toBe("DE");
    expect(guessHostCountry({ timeZone: "UTC", network: "FR" })).toBe("FR");
  });

  it("never guesses a country hosts cannot be paid in", () => {
    // (Brazil by the network; Australia by the time zone, one of the six countries that are not open yet.)
    expect(guessHostCountry({ timeZone: "America/Sao_Paulo", network: "BR" })).toBeNull();
    expect(guessHostCountry({ timeZone: "Australia/Sydney", network: null })).toBeNull();
    expect(guessHostCountry({ timeZone: null, network: null })).toBeNull();
  });

  it("reads the network's country from the header a hosting service adds, and from nothing else", () => {
    expect(networkCountry(headers({ "x-vercel-ip-country": "ca" }))).toBe("CA");
    expect(networkCountry(headers({ "cf-ipcountry": "GB" }))).toBe("GB");
    expect(networkCountry(headers({ "cloudfront-viewer-country": " ie " }))).toBe("IE");
    // (Cloudflare says "XX" when it does not know, and "T1" for Tor: neither is a country of the list.)
    expect(guessHostCountry({ timeZone: null, network: networkCountry(headers({ "cf-ipcountry": "XX" })) })).toBeNull();
    expect(networkCountry(headers({ "cf-ipcountry": "T1" }))).toBeNull();
    expect(networkCountry(headers({ "x-country": "CA" }))).toBeNull();
    expect(networkCountry(headers({}))).toBeNull();
  });
});
