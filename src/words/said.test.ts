import { describe, expect, it } from "vitest";
import { DOOR_WORDS } from "@/lib/app-door/door-words";
import { ENGLISH, LANGUAGES } from "@/lib/home/languages";
import { Refusal } from "@/lib/home/refusal";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { words } from "./areas";
import { refusalAreas, refusalSaid, saidIn } from "./said";

// No area made for refusals is translated yet, so the lookup is shown on two areas that are.
const HERE = ["sign-in", "door"] as const;

describe("a refusal thrown far from its page, said in the reader's language", () => {
  it("a refusal whose sentence is in the areas is said from there, in the reader's language", () => {
    const error = new Refusal(SIGN_IN_WORDS.passwordChanged);
    expect(refusalSaid(error, "en", HERE)).toBe(SIGN_IN_WORDS.passwordChanged);
    expect(refusalSaid(error, "de", HERE)).toBe(words("de", "sign-in").passwordChanged);
    expect(refusalSaid(error, "de", HERE)).not.toBe(SIGN_IN_WORDS.passwordChanged);
  });

  it("a refusal with blanks gets its own values in the translated sentence", () => {
    const error = new Refusal(DOOR_WORDS.update_needed, { app: "Creator Blvd" });
    const german = refusalSaid(error, "de", HERE);
    expect(german).toContain("Creator Blvd");
    expect(german).not.toBe(error.message);
    expect(german).not.toContain("{app}");
  });

  it("a blank without a value is never shown open: English, as it was made", () => {
    const sentence: string = DOOR_WORDS.update_needed;
    const error = new Refusal(sentence);
    expect(refusalSaid(error, "de", HERE)).toBe(error.message);
  });

  it("only the areas made for refusals are looked in: a label elsewhere is never borrowed", () => {
    expect(refusalSaid(new Refusal(SIGN_IN_WORDS.passwordChanged), "de")).toBe(SIGN_IN_WORDS.passwordChanged);
    expect(refusalSaid(new Refusal("Nobody has moved this sentence yet."), "de", HERE)).toBe("Nobody has moved this sentence yet.");
    for (const area of refusalAreas()) expect(area.endsWith("-refusals")).toBe(true);
  });

  it("the same English said two ways is not guessed at", () => {
    // "Sign in" is a heading and a button: French says "Connexion" on one and "Se connecter" on the other.
    const french = saidIn(["sign-in", "account-web"], "fr");
    expect(french.get(SIGN_IN_WORDS.signInTitle)).toBeNull();
    expect(refusalSaid(new Refusal(SIGN_IN_WORDS.signInTitle), "fr", ["sign-in", "account-web"])).toBe(SIGN_IN_WORDS.signInTitle);
  });

  it("no refusal is said two ways in any language", () => {
    for (const { code } of LANGUAGES) {
      if (code === ENGLISH) continue;
      const twice = [...saidIn(refusalAreas(), code)].filter(([, said]) => said === null).map(([english]) => english);
      expect(twice, `${code}: the same English refusal has two translations`).toEqual([]);
    }
  });
});
