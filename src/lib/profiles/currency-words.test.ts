import { describe, expect, it } from "vitest";
import { HOST_COUNTRIES, SIX_HOST_COUNTRIES } from "./countries";
import { FEE_TERMS } from "@/lib/payments/fee-terms";
import { ownCurrencySaid, ownCurrencyWords, signUpCountryNotes } from "./currency-words";

describe("the line that names a host's own currency", () => {
  it("a host in Germany with a US-dollar price is paid in euros, changed when a call is paid: she is paid in her own name since plans/189", () => {
    expect(ownCurrencyWords("DE")).toBe("You'll be paid in your own currency, the euro. Stripe converts it at the rate on the day a call is paid.");
    expect(ownCurrencyWords("GB")).toBe("You'll be paid in your own currency, the British pound. Stripe converts it at the rate on the day a call is paid.");
  });

  it("a host whose price is in her own money has no such line: nothing is converted", () => {
    expect(ownCurrencySaid(FEE_TERMS, "DE", "en", "eur")).toBeNull();
    expect(ownCurrencySaid(FEE_TERMS, "GB", "en", "gbp")).toBeNull();
  });

  it("a host in Japan, paid in her own name, has it changed when a call is paid", () => {
    expect(ownCurrencyWords("JP")).toBe("You'll be paid in your own currency, the Japanese yen. Stripe converts it at the rate on the day a call is paid.");
  });

  it("a host in the United States has no line, and every country abroad names a currency", () => {
    expect(ownCurrencyWords("US")).toBeNull();
    for (const { code } of [...HOST_COUNTRIES, ...SIX_HOST_COUNTRIES]) {
      if (code !== "US") expect(ownCurrencyWords(code)).toMatch(/your own currency, the /);
    }
  });

  it("the sign-up form's list has the currency sentence for every country abroad, and nothing about a fee", () => {
    // (Her fee is the one line under her price since 29 December 2026. The form shows this sentence only where her price is in US dollars.)
    const open = signUpCountryNotes(true);
    expect(open.US).toBeUndefined();
    expect(open.DE).toBe(ownCurrencyWords("DE"));
    expect(signUpCountryNotes(false).DE).toBe(open.DE);
    expect(open.AU).toBe(ownCurrencyWords("AU"));
    expect(open.HU).toBe("You'll be paid in your own currency, the Hungarian forint. Stripe converts it at the rate on the day you collect.");
    expect(signUpCountryNotes(false).AU).toBeUndefined();
  });
});
