import { describe, expect, it } from "vitest";
import { startPlan, startShown, HOSTING_FRAME_WORDS, type StartFacts } from "@/lib/home/hosting-frame-words";
import { sixSteps, sixStepsIntro } from "./six-steps";

const nobody: StartFacts = { status: null, identityPassed: false, proven: false, paid: false, payoutsReady: false, hasHours: false };

// plans/176-two-steps-to-start.md: a copy of the phone app from before then draws one button for each of the six
// steps by the step's name. It is still answered with them.
describe("the six steps of before, for copies of the phone app that are already on a phone", () => {
  it("are the names and sentences those copies know", () => {
    expect(sixSteps(nobody).map((step) => step.key)).toEqual(["profile", "account", "approval", "identity", "calendar"]);
    expect(sixSteps({ ...nobody, status: "pending", paid: true }).map((step) => [step.key, step.done])).toEqual([["profile", true], ["account", false], ["approval", false], ["identity", false], ["payouts", false], ["calendar", false]]);
    expect(sixSteps(nobody)[0].text).toBe("Fill in your profile.");
    expect(sixSteps({ ...nobody, status: "pending", paid: true })[4].text).toBe("Set up payouts, so you can be paid for calls.");
  });

  it("the line above them no longer says that people can ask only once the steps are done", () => {
    expect(sixStepsIntro(true)).toBe("You need the ID check and your payouts to accept a call.");
    expect(sixStepsIntro(false)).toBe("You need the ID check to accept a call.");
  });

  it("are all done exactly when the two steps of today are done and her page is showing: the two lists go away together", () => {
    const yesNo = [true, false];
    for (const status of [null, "pending", "approved", "declined", "suspended"]) {
      for (const identityPassed of yesNo) for (const proven of yesNo) for (const paid of yesNo) for (const payoutsReady of yesNo) for (const hasHours of yesNo) {
        const facts: StartFacts = { status, identityPassed, proven, paid, payoutsReady, hasHours };
        expect(sixSteps(facts).every((step) => step.done), JSON.stringify(facts)).toBe(!startShown(facts, startPlan(facts, HOSTING_FRAME_WORDS.steps)));
      }
    }
  });
});
