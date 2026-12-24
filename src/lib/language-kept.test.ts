import { beforeEach, describe, expect, it, vi } from "vitest";

// Whether an account is a founder's is the one thing read from the database here; the writing is checked for real in scripts/language-check.ts.
const founders = vi.fn();
vi.mock("@/db", async () => ({ db: { select: () => ({ from: () => ({ where: () => founders() }) }) }, schema: await vi.importActual("@/db/schema") }));

import { APP_HEADER, LANGUAGE_HEADER } from "./app-door/rules";
import { LANGUAGE_COOKIE, languageOfAsker, languageToldBy, languageToWriteIn, learnLanguageQuietly } from "./language-kept";

beforeEach(() => {
  founders.mockReset().mockResolvedValue([]);
});

describe("what a request says about its sender's language", () => {
  /** The choice and the first known language; everything the sender said, in order, is tried on its own below. */
  const told = (headers: Record<string, string>) => {
    const { picked, detected } = languageToldBy(new Headers(headers));
    return { picked, detected };
  };

  it("everything the sender said is handed on in its order, for the page's rule: the first that is OPEN", () => {
    expect(languageToldBy(new Headers({ "accept-language": "fr-CA,de;q=0.9,en;q=0.8" })).tags).toEqual(["fr-CA", "de", "en"]);
    expect(languageToldBy(new Headers({ [APP_HEADER]: "ios 1.2.0", [LANGUAGE_HEADER]: "ja-JP,en-US", "accept-language": "de" })).tags).toEqual(["ja-JP", "en-US"]);
    expect(languageToldBy(new Headers({ [APP_HEADER]: "android 1.0.0", "accept-language": "ja" })).tags).toEqual([]);
  });

  it("a browser says it in Accept-Language: the first language that is one of ours, open or not", () => {
    expect(told({ "accept-language": "de-CH,de;q=0.9,en;q=0.8" })).toEqual({ picked: null, detected: "de" });
    expect(told({ "accept-language": "tlh,pt-PT;q=0.8,en;q=0.5" })).toEqual({ picked: null, detected: "pt-PT" });
    expect(told({ "accept-language": "en-GB,de;q=0.5" })).toEqual({ picked: null, detected: "en" });
  });

  it("the phone app says it in its own mark, and nothing else of its request is read", () => {
    expect(told({ [APP_HEADER]: "ios 1.2.0", [LANGUAGE_HEADER]: "ja-JP,en-US", "accept-language": "de" })).toEqual({ picked: null, detected: "ja" });
    expect(told({ "expo-origin": "connect://", [LANGUAGE_HEADER]: "ja-JP", "accept-language": "de" })).toEqual({ picked: null, detected: "ja" });
    expect(told({ [APP_HEADER]: "ios 1.2.0", [LANGUAGE_HEADER]: "de", cookie: `${LANGUAGE_COOKIE}=fr` })).toEqual({ picked: null, detected: "de" });
  });

  it("a copy of the app from before this plan says nothing, even where its phone adds a browser's header", () => {
    expect(told({ "expo-origin": "connect://", "accept-language": "ja" })).toEqual({ picked: null, detected: null });
    expect(told({ [APP_HEADER]: "android 1.0.0", "accept-language": "ja", cookie: `${LANGUAGE_COOKIE}=fr` })).toEqual({ picked: null, detected: null });
  });

  it("a browser cannot speak through the app's mark", () => {
    expect(told({ [LANGUAGE_HEADER]: "ja", "accept-language": "de" })).toEqual({ picked: null, detected: "de" });
  });

  it("a request that says nothing we know says nothing", () => {
    expect(told({})).toEqual({ picked: null, detected: null });
    expect(told({ "accept-language": "tlh" })).toEqual({ picked: null, detected: null });
  });

  it("the cookie of the small link is the person's own choice, and only one of our codes counts", () => {
    expect(told({ cookie: `other=1; ${LANGUAGE_COOKIE}=zh-Hant; more=2`, "accept-language": "de" })).toEqual({ picked: "zh-Hant", detected: "de" });
    expect(told({ cookie: `${LANGUAGE_COOKIE}=klingon` }).picked).toBeNull();
    expect(told({ cookie: `x${LANGUAGE_COOKIE}=de` }).picked).toBeNull();
  });
});

describe("the language to write to somebody in", () => {
  it("is their account's language while it is open, and English otherwise", () => {
    expect(languageToWriteIn({ language: "de" }, ["de"])).toBe("de");
    expect(languageToWriteIn({ language: "de" }, ["ja"])).toBe("en");
    expect(languageToWriteIn({ language: null }, ["de"])).toBe("en");
    expect(languageToWriteIn({ language: "klingon" }, ["de"])).toBe("en");
    expect(languageToWriteIn(null, ["de"])).toBe("en");
    expect(languageToWriteIn({ language: "en" }, ["de"])).toBe("en");
  });
});

describe("the language of the person asking", () => {
  const person = (language: string | null, languageChosen: boolean) => ({ id: "u1", kept: { language, languageChosen } });

  it("nobody signed in: the first of their languages that is open", async () => {
    expect(await languageOfAsker({ person: null, tags: ["fr-CA", "de"], open: ["de"] })).toBe("de");
    expect(await languageOfAsker({ person: null, tags: ["fr-CA"], open: ["de"] })).toBe("en");
  });

  it("the founder's list is only asked about for a choice that is closed", async () => {
    expect(await languageOfAsker({ person: person("de", true), tags: [], open: ["de"] })).toBe("de");
    expect(await languageOfAsker({ person: person("ja", false), tags: ["de"], open: ["de"] })).toBe("de");
    expect(founders).not.toHaveBeenCalled();
    expect(await languageOfAsker({ person: person("ja", true), tags: ["de"], open: ["de"] })).toBe("de");
    expect(founders).toHaveBeenCalledTimes(1);
    founders.mockResolvedValue([{ userId: "u1" }]);
    expect(await languageOfAsker({ person: person("ja", true), tags: ["de"], open: ["de"] })).toBe("ja");
  });
});

describe("learning an account's language", () => {
  it("never fails the sign-in it rides on", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    // The stand-in database above cannot write: the attempt fails, and that is swallowed and said in the log.
    await expect(learnLanguageQuietly("u1", new Headers({ "accept-language": "de" }), { at: "signed in", secondStepOpen: true })).resolves.toBeUndefined();
    expect(said).toHaveBeenCalledTimes(1);
    said.mockRestore();
  });

  it("does nothing where there is no request to learn from, or the request says nothing", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    await learnLanguageQuietly("u1", null, { at: "still here" });
    await learnLanguageQuietly("u1", new Headers({ "accept-language": "tlh" }), { at: "still here" });
    // A choice made while signed out is taken at a sign-in only: here there is nothing to write, so nothing is tried.
    await learnLanguageQuietly("u1", new Headers({ cookie: `${LANGUAGE_COOKIE}=fr` }), { at: "made" });
    await learnLanguageQuietly("u1", new Headers({ cookie: `${LANGUAGE_COOKIE}=fr` }), { at: "still here" });
    expect(said).not.toHaveBeenCalled();
    said.mockRestore();
  });
});
