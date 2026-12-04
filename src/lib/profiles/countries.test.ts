import { describe, expect, it } from "vitest";
import { HOME_COUNTRY, HOST_COUNTRIES, hostCountries, hostCountryName, isHostCountry, SIX_HOST_COUNTRIES } from "./countries";

describe("where a host can be based", () => {
  it("is 33 countries, each written as two capital letters, none twice", () => {
    expect(HOST_COUNTRIES).toHaveLength(33);
    for (const country of HOST_COUNTRIES) expect(country.code).toMatch(/^[A-Z]{2}$/);
    expect(new Set(HOST_COUNTRIES.map((country) => country.code)).size).toBe(HOST_COUNTRIES.length);
    expect(new Set(HOST_COUNTRIES.map((country) => country.name)).size).toBe(HOST_COUNTRIES.length);
  });
  it("is in the order of the names, as the form shows it", () => {
    const names = HOST_COUNTRIES.map((country) => country.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
  it("has the United States, the United Kingdom, Canada, Switzerland and the euro countries that were tried", () => {
    for (const open of [true, false]) for (const code of [HOME_COUNTRY, "US", "GB", "CA", "CH", "DE", "FR", "ES"]) expect(isHostCountry(code, open)).toBe(true);
  });
  it("does not have the countries Stripe refuses to pay from a US account, nor Iceland", () => {
    for (const open of [true, false]) for (const code of ["MX", "BR", "AR", "CL", "CO", "PE", "UY", "IS"]) expect(isHostCountry(code, open)).toBe(false);
  });
  it("has the six countries of plans/78 while they are open, and not while the founder has closed them", () => {
    expect(SIX_HOST_COUNTRIES.map((country) => country.code)).toEqual(["AU", "GI", "HK", "JP", "NZ", "SG"]);
    for (const { code } of SIX_HOST_COUNTRIES) {
      expect(isHostCountry(code, true)).toBe(true);
      expect(isHostCountry(code, false)).toBe(false);
    }
    expect(hostCountries(false)).toEqual(HOST_COUNTRIES);
    // 39 with them, none twice, and in the order of the names, as the form shows it.
    const open = hostCountries(true);
    expect(open).toHaveLength(39);
    expect(new Set(open.map((country) => country.code)).size).toBe(39);
    expect(open.map((country) => country.name)).toEqual([...open.map((country) => country.name)].sort((a, b) => a.localeCompare(b)));
  });
  it("takes a code only exactly as written", () => {
    for (const code of ["", "us", "gb", "USA", " US", "U", "United States", "au"]) expect(isHostCountry(code, true)).toBe(false);
  });
  it("names a country, and gives the code back for one that is not in the list", () => {
    expect(hostCountryName("GB")).toBe("United Kingdom");
    expect(hostCountryName("US")).toBe("United States");
    // One of the six has its name also while they are closed: a host may be there already.
    expect(hostCountryName("AU")).toBe("Australia");
    expect(hostCountryName("BR")).toBe("BR");
  });
});
