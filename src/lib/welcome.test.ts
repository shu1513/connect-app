import { beforeEach, describe, expect, it, vi } from "vitest";

// Only the plain rules are tried here: what the welcome step shows one person, in which words, and when the tick
// is asked for. The writing itself is tried against a real database by scripts/agreements-check.ts.
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {}, schema: {} }));
const accept = vi.fn<(input: unknown) => Promise<"done">>(async () => "done");
vi.mock("@/legal/accept", () => ({ acceptGeneralAgreements: (input: unknown) => accept(input) }));

import { finishSigningUp, welcomeAgreements, welcomeWords } from "./welcome";

const now = new Date("2026-12-06T12:00:00.000Z");
const names = (owes: { general: boolean; hostAgreement: boolean }) => welcomeAgreements(owes, now).map((one) => one.name);

describe("what the welcome step asks one person to accept (plans/91)", () => {
  it("the three general documents at sign-up and when they have a new version", () => {
    expect(names({ general: true, hostAgreement: false })).toEqual(["terms-of-service", "payment-terms", "community-rules"]);
  });

  it("only the Host Agreement for a host whose general documents are in order", () => {
    const asked = welcomeAgreements({ general: false, hostAgreement: true }, now);
    expect(asked.map((one) => one.name)).toEqual(["host-agreement"]);
    // The link leads to exactly the version the button accepts.
    expect(asked[0].href).toBe(`/host-agreement?version=${asked[0].version}`);
  });

  it("all four on one screen when both have a new version", () => {
    expect(names({ general: true, hostAgreement: true })).toEqual(["terms-of-service", "payment-terms", "community-rules", "host-agreement"]);
  });

  it("someone who owes nothing is still named the general documents, as before", () => {
    expect(names({ general: false, hostAgreement: false })).toEqual(["terms-of-service", "payment-terms", "community-rules"]);
  });
});

describe("the welcome step's words", () => {
  it("a first sign-up: one last step, with the tick", () => {
    expect(welcomeWords({ general: true, hostAgreement: false }, false, "Ann")).toEqual({ title: "One last step", intro: "Welcome, Ann. Your email address is confirmed.", adult: true, sentence: 'By pressing "Finish sign-up" you agree to the', button: "Finish sign-up" });
  });

  it("new general terms, with or without a new Host Agreement: updated terms, with the tick", () => {
    const words = { title: "We have updated our terms", intro: "Ann, please read the current terms and accept them to carry on.", adult: true, sentence: 'By pressing "Accept the updated terms" you agree to the updated', button: "Accept the updated terms" };
    expect(welcomeWords({ general: true, hostAgreement: false }, true, "Ann")).toEqual(words);
    expect(welcomeWords({ general: true, hostAgreement: true }, true, "Ann")).toEqual(words);
  });

  it("only a new Host Agreement: its own title and button, and no tick", () => {
    expect(welcomeWords({ general: false, hostAgreement: true }, true, "Hana")).toEqual({ title: "We have updated the Host Agreement", intro: "Hana, please read the new version and accept it to carry on.", adult: false, sentence: 'By pressing "Accept the new version" you agree to the updated', button: "Accept the new version" });
  });

  it("the sentence beside the button always names the button's own words", () => {
    for (const owes of [{ general: true, hostAgreement: false }, { general: false, hostAgreement: true }, { general: true, hostAgreement: true }])
      for (const returning of [true, false]) {
        const words = welcomeWords(owes, returning, "Ann");
        expect(words.sentence).toContain(`"${words.button}"`);
      }
  });
});

describe("finishing the step", () => {
  const given = { shown: {}, timeZone: "UTC" };
  beforeEach(() => accept.mockClear());

  it("someone who owes nothing is answered at once, and nothing is written", async () => {
    expect(await finishSigningUp({ id: "a", welcomed: true, owes: { general: false, hostAgreement: false } }, { ...given, adult: true })).toBe("already");
    expect(accept).not.toHaveBeenCalled();
  });

  it("the general documents need the tick", async () => {
    expect(await finishSigningUp({ id: "a", welcomed: false, owes: { general: true, hostAgreement: false } }, { ...given, adult: false })).toBe("boxes");
    expect(await finishSigningUp({ id: "a", welcomed: false, owes: { general: true, hostAgreement: true } }, { ...given, adult: false })).toBe("boxes");
    expect(accept).not.toHaveBeenCalled();
    expect(await finishSigningUp({ id: "a", welcomed: false, owes: { general: true, hostAgreement: false } }, { ...given, adult: true })).toBe("done");
    expect(accept).toHaveBeenCalledTimes(1);
  });

  it("a host who is only asked for a new Host Agreement is not asked for the tick again", async () => {
    expect(await finishSigningUp({ id: "h", welcomed: false, owes: { general: false, hostAgreement: true } }, { ...given, adult: false })).toBe("done");
    expect(accept).toHaveBeenCalledWith({ userId: "h", shown: {}, timeZone: "UTC" });
  });
});
