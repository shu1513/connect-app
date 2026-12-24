import { beforeEach, describe, expect, it, vi } from "vitest";

// Only the plain rules are tried here: what the welcome step shows one person, in which words, and when the tick
// is asked for. The writing itself is tried against a real database by scripts/agreements-check.ts.
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {}, schema: {} }));
const accept = vi.fn<(input: unknown) => Promise<"done" | "boxes">>(async () => "done");
vi.mock("@/legal/accept", () => ({ acceptGeneralAgreements: (input: unknown) => accept(input) }));

import { SIGN_IN_WORDS } from "./home/sign-in-words";
import { translated } from "./home/translated";
import { WELCOME_WORDS } from "./home/welcome-words";
import { finishSigningUp, signUpStep, welcomeAgreements, welcomeWords } from "./welcome";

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

describe("what the sign-up form shows above its button (plans/112)", () => {
  it("the tick, a sentence that names the button's own words, and the three general documents with their exact versions", () => {
    const step = signUpStep(now);
    expect(step.adult).toBe("I am 18 or older.");
    expect(step.button).toBe("Create account");
    // The sentence must name the button as it is written on the button: that is what makes pressing it an acceptance.
    expect(step.sentence).toBe(`By pressing "${step.button}" you agree to the`);
    expect(step.agreements.map((one) => one.name)).toEqual(["terms-of-service", "payment-terms", "community-rules"]);
    expect(step.agreements.every((one) => one.href.endsWith(`?version=${one.version}`))).toBe(true);
    // The same documents, in the same versions, as the welcome step would ask of this person.
    expect(step.agreements).toEqual(welcomeAgreements({ general: true, hostAgreement: false }, now));
  });
});

describe("the welcome step's words", () => {
  it("a first sign-up: one last step, with the tick", () => {
    expect(welcomeWords({ general: true, hostAgreement: false }, false, "Ann")).toEqual({ title: "One last step", intro: "Welcome, Ann. Your email address is confirmed.", adult: true, sentence: 'By pressing "Finish sign-up" you agree to the', whole: null, button: "Finish sign-up" });
  });

  it("new general terms, with or without a new Host Agreement: updated terms, with the tick", () => {
    const words = { title: "We have updated our terms", intro: "Ann, please read the current terms and accept them to carry on.", adult: true, sentence: 'By pressing "Accept the updated terms" you agree to the updated', whole: null, button: "Accept the updated terms" };
    expect(welcomeWords({ general: true, hostAgreement: false }, true, "Ann")).toEqual(words);
    expect(welcomeWords({ general: true, hostAgreement: true }, true, "Ann")).toEqual(words);
  });

  it("only a new Host Agreement: its own title and button, and no tick", () => {
    expect(welcomeWords({ general: false, hostAgreement: true }, true, "Hana")).toEqual({ title: "We have updated the Host Agreement", intro: "Hana, please read the new version and accept it to carry on.", adult: false, sentence: 'By pressing "Accept the new version" you agree to the updated', whole: null, button: "Accept the new version" });
  });

  it("the whole sentence, as the website says it: the button's words and each document's name, its place marked (plans/171, piece 1c)", () => {
    const general = ["Terms of Service", "Payment Terms", "Community Rules"];
    expect(welcomeWords({ general: true, hostAgreement: false }, false, "Ann", general).whole).toBe('By pressing "Finish sign-up" you agree to the <first>Terms of Service</first>, the <second>Payment Terms</second> and the <third>Community Rules</third>.');
    expect(welcomeWords({ general: true, hostAgreement: true }, true, "Ann", [...general, "Host Agreement"]).whole).toBe(
      'By pressing "Accept the updated terms" you agree to the updated <first>Terms of Service</first>, the <second>Payment Terms</second>, the <third>Community Rules</third> and the <fourth>Host Agreement</fourth>.',
    );
    expect(welcomeWords({ general: false, hostAgreement: true }, true, "Hana", ["Host Agreement"]).whole).toBe('By pressing "Accept the new version" you agree to the updated <first>Host Agreement</first>.');
    // No sentence names five documents: none is said, rather than one that leaves a document out.
    expect(welcomeWords({ general: true, hostAgreement: true }, true, "Ann", [...general, "Host Agreement", "One more"]).whole).toBeNull();
  });

  it("in another language the button, the sentence that names it and the step's other words are all in that language", () => {
    const german = {
      language: "de",
      welcome: translated(WELCOME_WORDS, { lastTitle: [WELCOME_WORDS.lastTitle, "Ein letzter Schritt"], lastIntro: [WELCOME_WORDS.lastIntro, "Willkommen, {name}."], lastButton: [WELCOME_WORDS.lastButton, "Registrierung abschließen"] }),
      signIn: translated(SIGN_IN_WORDS, { agreeOne: [SIGN_IN_WORDS.agreeOne, "Mit „{button}“ stimmst du diesem Dokument zu: <first>{first}</first>."] }),
    };
    expect(welcomeWords({ general: true, hostAgreement: false }, false, "Ann", ["Terms of Service"], german)).toEqual({
      title: "Ein letzter Schritt",
      intro: "Willkommen, Ann.",
      adult: true,
      sentence: 'By pressing "Registrierung abschließen" you agree to the',
      whole: "Mit „Registrierung abschließen“ stimmst du diesem Dokument zu: <first>Terms of Service</first>.",
      button: "Registrierung abschließen",
    });
  });

  it("the sign-up form's step: the tick, the button and the whole sentence, in English and in another language", () => {
    const step = signUpStep(now);
    expect(step.whole).toBe('By pressing "Create account" you agree to the <first>Terms of Service</first>, the <second>Payment Terms</second> and the <third>Community Rules</third>.');
    const german = signUpStep(now, { language: "de", signIn: translated(SIGN_IN_WORDS, { adult: [SIGN_IN_WORDS.adult, "Ich bin 18 oder älter."], createAccount: [SIGN_IN_WORDS.createAccount, "Konto erstellen"], agreeThree: [SIGN_IN_WORDS.agreeThree, "Mit „{button}“ stimmst du zu: <first>{first}</first>, <second>{second}</second>, <third>{third}</third>."] }) });
    expect([german.adult, german.button, german.whole]).toEqual(["Ich bin 18 oder älter.", "Konto erstellen", "Mit „Konto erstellen“ stimmst du zu: <first>Terms of Service</first>, <second>Payment Terms</second>, <third>Community Rules</third>."]);
    expect(german.agreements).toEqual(step.agreements);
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
    expect(await finishSigningUp({ id: "a", welcomed: true }, { ...given, adult: true })).toBe("already");
    expect(accept).not.toHaveBeenCalled();
  });

  it("the tick is handed on as it was given, and judged in the writing, with the person's line locked", async () => {
    expect(await finishSigningUp({ id: "h", welcomed: false }, { ...given, adult: false })).toBe("done");
    expect(accept).toHaveBeenLastCalledWith({ userId: "h", adult: false, shown: {}, timeZone: "UTC" });
    expect(await finishSigningUp({ id: "a", welcomed: false }, { ...given, adult: true })).toBe("done");
    expect(accept).toHaveBeenLastCalledWith({ userId: "a", adult: true, shown: {}, timeZone: "UTC" });
  });

  it("what the writing answers is what the step answers", async () => {
    accept.mockResolvedValueOnce("boxes");
    expect(await finishSigningUp({ id: "a", welcomed: false }, { ...given, adult: false })).toBe("boxes");
  });
});
