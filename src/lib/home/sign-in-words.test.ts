import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { faultsOfEnglish } from "./translation-rules";
import { FRAME_WORDS } from "./frame-words";
import { WAY_WORDS } from "./on-the-way";
import { say } from "./say";
import { SIGN_IN_WORDS } from "./sign-in-words";
import { sentencesOf } from "./translated";

const source = (path: string) => readFileSync(path, "utf8");

describe("the sentences of the pages before someone is in", () => {
  it("the sentence above the sign-up button reads as it did, and names the button's own words", () => {
    // docs/legal/lawyer-review-2026-12-03.md, point 1: the button's words are named, and the documents follow.
    const filled = say(SIGN_IN_WORDS.agreeThree, { button: SIGN_IN_WORDS.createAccount, first: "Terms of Service", second: "Payment Terms", third: "Community Rules" }, "en");
    expect(filled.replace(/<\/?[a-z]+>/g, "")).toBe('By pressing "Create account" you agree to the Terms of Service, the Payment Terms and the Community Rules.');
    expect(say(SIGN_IN_WORDS.agreeOne, { button: "Create account", first: "Host Agreement" }, "en").replace(/<\/?[a-z]+>/g, "")).toBe('By pressing "Create account" you agree to the Host Agreement.');
    expect(say(SIGN_IN_WORDS.agreeTwo, { button: "Create account", first: "A", second: "B" }, "en").replace(/<\/?[a-z]+>/g, "")).toBe('By pressing "Create account" you agree to the A and the B.');
  });

  it("the form draws that sentence with the button's own words, and its button says them", () => {
    const form = source("src/components/auth-forms.tsx");
    expect(form).toContain("<AgreementSentence sentences={[words.agreeOne, words.agreeTwo, words.agreeThree]} button={words.createAccount} agreements={step.agreements} language={language} />");
    expect(form).toContain("{busy ? words.creating : words.createAccount}");
    // (What the sentence draws, each name a link to its own version, is tried in src/components/agreement-sentence.test.ts.)
  });

  it("a few sentences are pinned to the letter (the founder's words, and what nobody is told)", () => {
    expect(SIGN_IN_WORDS.adult).toBe("I am 18 or older.");
    expect(say(WAY_WORDS.signUp, { host: "Maya Lopez" }, "en")).toBe("Sign up to book a call with Maya Lopez");
    expect(WAY_WORDS.toBook).toBe("Sign up to book this call");
    // Neither answer says whether the address has an account.
    expect(SIGN_IN_WORDS.resetSent).toMatch(/^If that address has an account, /);
    expect(SIGN_IN_WORDS.sentAgain).toMatch(/^If that address has an account waiting to be confirmed, /);
    expect(SIGN_IN_WORDS.noMatch).toBe("That email and password did not match.");
  });

  it("every English sentence is sound: its blanks and plural forms can be read", () => {
    for (const area of [SIGN_IN_WORDS, WAY_WORDS, FRAME_WORDS]) for (const { name, english } of sentencesOf(area)) expect(faultsOfEnglish(english), name).toEqual([]);
  });

  it("no page of these writes a sentence of its own any more", () => {
    // What a person reads stands between tags, or in quotes after a label; a letter there would be a sentence left behind.
    for (const page of ["signup", "login", "forgot-password", "reset-password", "check-email", "language"]) {
      const text = source(`src/app/${page}/page.tsx`);
      const shown = [...text.matchAll(/>\s*([A-Z][a-z]+[^<>{}]*)</g)].map((found) => found[1].trim());
      expect(shown, page).toEqual([]);
      expect(text, page).not.toMatch(/export const metadata/);
    }
    const forms = source("src/components/auth-forms.tsx");
    expect([...forms.matchAll(/>\s*([A-Z][a-z]+[^<>{}]*)</g)].map((found) => found[1].trim())).toEqual([]);
    expect([...forms.matchAll(/(?:label|aria-label)="([^"]+)"/g)].map((found) => found[1])).toEqual([]);
  });
});
