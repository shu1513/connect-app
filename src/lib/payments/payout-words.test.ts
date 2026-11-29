import { describe, expect, it } from "vitest";
import { PAYOUT_WORDS } from "./payout-words";

describe("where a host's payout account stands, as the website and the app both say it", () => {
  it("the sentences the website's page has always shown, to the letter", () => {
    expect(PAYOUT_WORDS.ready).toBe("Your payout account is ready. You can host paid calls.");
    expect(PAYOUT_WORDS.readyOnReturn).toBe("Your payout account is ready.");
    expect(PAYOUT_WORDS.notReady).toBe(
      "Your payout account is not ready yet. Stripe may still be checking your details, which can take a few minutes: look at this page again. If Stripe needs something more from you, you can continue the setup below. If the setup cannot be continued, write to support.",
    );
    expect(PAYOUT_WORDS.notStarted).toBe("To host paid calls, set up a payout account. Stripe collects your identity and bank details on its own secure pages; we never see them.");
    expect(PAYOUT_WORDS.lastKnown).toBe("We could not check your payout account with Stripe just now. What is shown here is what we last knew.");
    expect(PAYOUT_WORDS.off).toBe("Paid calls are switched off because Stripe is not set up.");
    expect([PAYOUT_WORDS.setUp, PAYOUT_WORDS.goOn, PAYOUT_WORDS.update]).toEqual(["Set up payouts", "Continue payout setup", "Update your payout details at Stripe"]);
  });

  it("is only about the account: nothing about earnings, collecting them, the fee, a project, a contribution or a tip", () => {
    const all = Object.values(PAYOUT_WORDS).join(" ").toLowerCase();
    for (const word of ["earning", "collect your", "fee", "4.9", "cents", "statement", "project", "contribut", "diary", " tip"]) expect(all).not.toContain(word);
  });
});
