import { describe, expect, it } from "vitest";
import { backFrom, nextStartScreen, screenAfterSignIn, startAddress, startScreen, type StartScreenFacts } from "./start-screens";

const none: StartScreenFacts = { status: null, identityPassed: false, proven: false, paid: false, payoutsReady: false, hasHours: false, moving: false, canConnect: true };
const made: StartScreenFacts = { ...none, status: "pending", paid: true };

describe("the screen `/start` shows (plans/181)", () => {
  it("follows what she has done", () => {
    expect(nextStartScreen(none)).toBe("profile");
    // Her hours right after her price, then her account (the founder, 27 December 2026).
    expect(nextStartScreen(made)).toBe("hours");
    expect(nextStartScreen({ ...made, hasHours: true })).toBe("account");
    expect(nextStartScreen({ ...made, status: "approved", proven: true })).toBe("hours");
    expect(nextStartScreen({ ...made, status: "approved", proven: true, hasHours: true })).toBe("verify");
    // Her ID is confirmed, her payouts are not.
    expect(nextStartScreen({ ...made, status: "approved", proven: true, hasHours: true, identityPassed: true })).toBe("verify");
    expect(nextStartScreen({ ...made, status: "approved", proven: true, hasHours: true, identityPassed: true, payoutsReady: true })).toBe("hosting");
  });

  it("someone who connected an account as a customer goes from her hours straight to step 3", () => {
    expect(nextStartScreen({ ...none, proven: true })).toBe("profile");
    expect(nextStartScreen({ ...made, status: "approved", proven: true })).toBe("hours");
    expect(nextStartScreen({ ...made, status: "approved", proven: true, hasHours: true })).toBe("verify");
  });

  it("sends to the Hosting page whoever these screens cannot help", () => {
    // (With no network to connect she still sets her hours here first: only then is there nothing left for these screens.)
    expect(startScreen({ ...made, canConnect: false })).toBe("hours");
    for (const facts of [{ ...made, status: "declined" }, { ...made, status: "suspended" }, { ...made, underage: true }, { ...made, moving: true }, { ...none, moving: true }, { ...made, hasHours: true, canConnect: false }]) {
      expect(startScreen(facts)).toBe("hosting");
      expect(startScreen(facts, "profile")).toBe("hosting");
    }
  });

  it("goes back only to a screen she has reached", () => {
    const atAccount: StartScreenFacts = { ...made, hasHours: true };
    expect(startScreen(atAccount, "hours")).toBe("hours");
    expect(startScreen(atAccount, "price")).toBe("price");
    expect(startScreen(atAccount, "profile")).toBe("profile");
    expect(startScreen(atAccount, "account")).toBe("account");
    expect(startScreen(atAccount, "verify")).toBe("account");
    expect(startScreen(atAccount, "elsewhere")).toBe("account");
    expect(startScreen(made, "account")).toBe("hours");
    // Before her profile is made the form goes back and forth by itself.
    expect(startScreen(none, "price")).toBe("profile");
    // Finished: nothing here to go back to.
    expect(startScreen({ ...atAccount, status: "approved", proven: true, identityPassed: true, payoutsReady: true }, "profile")).toBe("hosting");
  });

  it("with no network to connect, there is no account screen to go back to", () => {
    const atVerify: StartScreenFacts = { ...made, status: "approved", proven: true, hasHours: true, canConnect: false };
    expect(startScreen(atVerify, "account")).toBe("verify");
    expect(backFrom("verify", atVerify)).toBe("hours");
  });

  it("says where Back leads", () => {
    expect(backFrom("profile", made)).toBeNull();
    expect(backFrom("hours", made)).toBe("price");
    expect(backFrom("account", made)).toBe("hours");
    expect(backFrom("live", made)).toBe("account");
    expect(backFrom("verify", made)).toBe("account");
    expect(backFrom("live", { canConnect: false })).toBe("hours");
    expect(startAddress("price")).toBe("/start?at=price");
    expect(startAddress()).toBe("/start");
  });

  it("\"My page is live\" ends step 2: only when asked for, only while her page is public and step 3 is open", () => {
    const stepTwoDone: StartScreenFacts = { ...made, status: "approved", proven: true, hasHours: true, pageLive: true };
    // Never by itself: the screen she has not done yet is step 3.
    expect(nextStartScreen(stepTwoDone)).toBe("verify");
    expect(startScreen(stepTwoDone)).toBe("verify");
    expect(startScreen(stepTwoDone, "live")).toBe("live");
    // Her page is not public (hidden, or not approved yet): on to step 3.
    expect(startScreen({ ...stepTwoDone, pageLive: false }, "live")).toBe("verify");
    expect(startScreen({ ...stepTwoDone, pageLive: undefined }, "live")).toBe("verify");
    // Something of step 2 is still missing: that screen, not this one.
    expect(startScreen({ ...stepTwoDone, hasHours: false }, "live")).toBe("hours");
    expect(startScreen({ ...made, hasHours: true, pageLive: false }, "live")).toBe("account");
    // Someone who connected an account as a customer: her hours were the last thing, and lead here too.
    expect(startScreen({ ...stepTwoDone, canConnect: false }, "live")).toBe("live");
    // Step 3 done as well: nothing here any more.
    expect(startScreen({ ...stepTwoDone, identityPassed: true, payoutsReady: true }, "live")).toBe("hosting");
    for (const facts of [{ ...stepTwoDone, status: "suspended" }, { ...stepTwoDone, moving: true }, { ...stepTwoDone, underage: true }]) expect(startScreen(facts, "live")).toBe("hosting");
  });
});

describe("where a sign-in started on `/start` comes back to", () => {
  it("leads to \"My page is live\" with one proven account more, and back to \"Connect one of my accounts\" otherwise", () => {
    expect(startAddress(screenAfterSignIn(0, 1))).toBe("/start?at=live");
    expect(startAddress(screenAfterSignIn(1, 2))).toBe("/start?at=live");
    // The sign-in did not go through: she is told so where the buttons are, also when another account already counts.
    expect(startAddress(screenAfterSignIn(0, 0))).toBe("/start?at=account");
    expect(startAddress(screenAfterSignIn(1, 1))).toBe("/start?at=account");
  });
});
