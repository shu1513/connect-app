import { describe, expect, it } from "vitest";
import { DOOR_WORDS } from "@/lib/app-door/door-words";
import { Refusal } from "@/lib/home/refusal";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { words } from "./areas";
import { refusalSaid, textSaid } from "./said";

describe("a sentence made far from its page, said in the reader's language", () => {
  it("a refusal whose sentence is in an area is said from that area, in the reader's language", () => {
    const error = new Refusal(SIGN_IN_WORDS.passwordChanged);
    expect(refusalSaid(error, "en")).toBe(SIGN_IN_WORDS.passwordChanged);
    expect(refusalSaid(error, "de")).toBe(words("de", "sign-in").passwordChanged);
    expect(refusalSaid(error, "de")).not.toBe(SIGN_IN_WORDS.passwordChanged);
  });

  it("a refusal with blanks gets its own values in the translated sentence", () => {
    const error = new Refusal(DOOR_WORDS.update_needed, { app: "Creator Blvd" });
    expect(error.message).toContain("Creator Blvd");
    const german = refusalSaid(error, "de");
    expect(german).toContain("Creator Blvd");
    expect(german).not.toBe(error.message);
    expect(german).not.toContain("{app}");
  });

  it("a refusal that is in no area, and any other error, is shown as it is", () => {
    expect(refusalSaid(new Refusal("Nobody has moved this sentence yet."), "de")).toBe("Nobody has moved this sentence yet.");
    expect(refusalSaid(new Error("Plain."), "de")).toBe("Plain.");
    expect(refusalSaid("not an error", "de")).toBe("not an error");
  });

  it("a finished text is said again where it is one of an area's sentences, and left alone where not", () => {
    expect(textSaid(SIGN_IN_WORDS.passwordChanged, "de")).toBe(words("de", "sign-in").passwordChanged);
    expect(textSaid(SIGN_IN_WORDS.passwordChanged, "en")).toBe(SIGN_IN_WORDS.passwordChanged);
    expect(textSaid("Something nobody wrote down.", "de")).toBe("Something nobody wrote down.");
  });
});
