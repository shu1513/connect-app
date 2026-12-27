import { describe, expect, it } from "vitest";
import { backFrom, nextStartScreen, screenAfterSignIn, startAddress, startScreen, type StartScreenFacts } from "./start-screens";

const none: StartScreenFacts = { status: null, identityPassed: false, proven: false, paid: false, payoutsReady: false, hasHours: false, moving: false, canConnect: true };
const made: StartScreenFacts = { ...none, status: "pending", paid: true };

describe("the screen `/start` shows (plans/181)", () => {
  it("follows what she has done", () => {
    expect(nextStartScreen(none)).toBe("profile");
    expect(nextStartScreen(made)).toBe("account");
    expect(nextStartScreen({ ...made, status: "approved", proven: true })).toBe("hours");
    expect(nextStartScreen({ ...made, status: "approved", proven: true, hasHours: true })).toBe("verify");
    // Her ID is confirmed, her payouts are not.
    expect(nextStartScreen({ ...made, status: "approved", proven: true, hasHours: true, identityPassed: true })).toBe("verify");
    expect(nextStartScreen({ ...made, status: "approved", proven: true, hasHours: true, identityPassed: true, payoutsReady: true })).toBe("hosting");
  });

  it("someone who connected an account as a customer goes from her profile straight to her hours", () => {
    expect(nextStartScreen({ ...none, proven: true })).toBe("profile");
    expect(nextStartScreen({ ...made, status: "approved", proven: true })).toBe("hours");
  });

  it("sends to the Hosting page whoever these screens cannot help", () => {
    for (const facts of [{ ...made, status: "declined" }, { ...made, status: "suspended" }, { ...made, underage: true }, { ...made, moving: true }, { ...none, moving: true }, { ...made, canConnect: false }]) {
      expect(startScreen(facts)).toBe("hosting");
      expect(startScreen(facts, "profile")).toBe("hosting");
    }
  });

  it("goes back only to a screen she has reached", () => {
    const atHours: StartScreenFacts = { ...made, status: "approved", proven: true };
    expect(startScreen(atHours, "account")).toBe("account");
    expect(startScreen(atHours, "price")).toBe("price");
    expect(startScreen(atHours, "profile")).toBe("profile");
    expect(startScreen(atHours, "hours")).toBe("hours");
    expect(startScreen(atHours, "verify")).toBe("hours");
    expect(startScreen(atHours, "elsewhere")).toBe("hours");
    expect(startScreen(made, "hours")).toBe("account");
    // Before her profile is made the form goes back and forth by itself.
    expect(startScreen(none, "price")).toBe("profile");
    // Finished: nothing here to go back to.
    expect(startScreen({ ...atHours, hasHours: true, identityPassed: true, payoutsReady: true }, "profile")).toBe("hosting");
  });

  it("with no network to connect, there is no account screen to go back to", () => {
    const atHours: StartScreenFacts = { ...made, status: "approved", proven: true, canConnect: false };
    expect(startScreen(atHours, "account")).toBe("hours");
    expect(backFrom("hours", atHours)).toBe("price");
  });

  it("says where Back leads", () => {
    expect(backFrom("profile", made)).toBeNull();
    expect(backFrom("account", made)).toBe("price");
    expect(backFrom("hours", made)).toBe("account");
    expect(backFrom("verify", made)).toBe("hours");
    expect(startAddress("price")).toBe("/start?at=price");
    expect(startAddress()).toBe("/start");
  });
});

describe("where a sign-in started on `/start` comes back to", () => {
  it("leads on with one proven account more, and back to \"Connect one account\" otherwise", () => {
    expect(startAddress(screenAfterSignIn(0, 1))).toBe("/start");
    expect(startAddress(screenAfterSignIn(1, 2))).toBe("/start");
    // The sign-in did not go through: she is told so where the buttons are, also when another account already counts.
    expect(startAddress(screenAfterSignIn(0, 0))).toBe("/start?at=account");
    expect(startAddress(screenAfterSignIn(1, 1))).toBe("/start?at=account");
  });
});
