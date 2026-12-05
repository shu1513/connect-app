import { describe, expect, it } from "vitest";
import { signUpFeeNotes } from "@/lib/payments/pay-way";
import { HOST_COUNTRIES, SIX_HOST_COUNTRIES } from "./countries";
import { ownCurrencyWords, signUpCountryNotes } from "./currency-words";

describe("the line that names a host's own currency", () => {
  it("a host in Germany is paid in euros when she collects", () => {
    expect(ownCurrencyWords("DE")).toBe("You'll be paid in your own currency, the euro. Stripe converts it at the rate on the day you collect.");
    expect(ownCurrencyWords("GB")).toBe("You'll be paid in your own currency, the British pound. Stripe converts it at the rate on the day you collect.");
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

  it("the sign-up form shows the line for every country abroad, after the six's own fee", () => {
    const open = signUpCountryNotes(true);
    expect(open.US).toBeUndefined();
    expect(open.DE).toBe(ownCurrencyWords("DE"));
    expect(open.AU).toBe(`${signUpFeeNotes().AU} ${ownCurrencyWords("AU")}`);
    expect(signUpCountryNotes(false).AU).toBeUndefined();
  });
});
