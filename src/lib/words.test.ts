import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { say } from "./home/say";
import { onCheckDatabase, readTranslations, readTranslationsStrictly, translationsFrom, waitingMarkedIn, wordsIn } from "./words";

const folder = mkdtempSync(path.join(tmpdir(), "connect-words-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const put = (language: string, area: string, text: string) => {
  mkdirSync(path.join(folder, language), { recursive: true });
  writeFileSync(path.join(folder, language, `${area}.json`), text);
};

const ENGLISH = { title: "Your account", save: "Save", length: "{count, plural, one {# minute} other {# minutes}}" } as const;

put("de", "account", JSON.stringify({ title: ["Your account", "Dein Konto"], save: ["Keep", "Behalten"], odd: "not a pair", worse: ["one"] }));
put("de", "broken", "{ this is not a file of translations");
put("de", "list", "[]");

describe("a translation file, read from the disk", () => {
  it("gives the pairs it holds, and leaves out what is no pair", () => {
    expect(readTranslations("de", "account", folder)).toEqual({ title: ["Your account", "Dein Konto"], save: ["Keep", "Behalten"] });
  });

  it("no file, or no folder for the language, means nothing is translated yet", () => {
    expect(readTranslations("de", "nothing-here", folder)).toEqual({});
    expect(readTranslations("ja", "account", folder)).toEqual({});
  });

  it("English has no file, and only an area's name is ever looked for", () => {
    put("en", "account", JSON.stringify({ title: ["Your account", "Something else"] }));
    expect(readTranslations("en", "account", folder)).toEqual({});
    expect(readTranslations("de", "../de/account", folder)).toEqual({});
    expect(readTranslations("de", "Account", folder)).toEqual({});
    expect(readTranslations("../de" as never, "account", folder)).toEqual({});
  });

  it("a file that is no file of translations is said in the log, and counts as none", () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(readTranslations("de", "broken", folder)).toEqual({});
    expect(readTranslations("de", "list", folder)).toEqual({});
    expect(said).toHaveBeenCalledTimes(2);
    said.mockRestore();
  });

  it("is read strictly", () => {
    expect(() => translationsFrom("null")).toThrow();
    expect(translationsFrom('{"a":["x","y"],"b":["x",1],"c":["x","y","z"]}')).toEqual({ a: ["x", "y"] });
    // A sentence may be named like something every object has.
    expect(Object.entries(translationsFrom('{"__proto__":["Source","Translation"]}'))).toEqual([["__proto__", ["Source", "Translation"]]]);
  });
});

describe("the same file, for the tool that writes a round", () => {
  it("only a file that is not there counts as empty", () => {
    expect(readTranslationsStrictly("de", "nothing-here", folder)).toEqual({});
    expect(readTranslationsStrictly("ja", "account", folder)).toEqual({});
  });

  it("a file that is there and cannot be read stops the round, so it is never written over", () => {
    expect(() => readTranslationsStrictly("de", "broken", folder)).toThrow();
    expect(() => readTranslationsStrictly("de", "list", folder)).toThrow("must hold one object");
    // The file the reader for pages takes two good pairs from holds two entries that are no pairs.
    expect(() => readTranslationsStrictly("de", "account", folder)).toThrow('"odd" is not');
    expect(() => readTranslationsStrictly("de", "../de/account", folder)).toThrow();
  });
});

describe("an area's sentences in a language", () => {
  it("English is the object itself", () => {
    expect(wordsIn("en", "account", ENGLISH, folder)).toBe(ENGLISH);
  });

  it("another language: translated where the translation was made from this English, English where not", () => {
    const german = wordsIn("de", "account", ENGLISH, folder);
    expect(german.title).toBe("Dein Konto");
    // "save" was translated from "Keep"; the code says "Save" now.
    expect(german.save).toBe("Save");
    expect(say(german.length, { count: 1 }, "de")).toBe("1 minute");
  });

  it("a language with no file at all reads English throughout", () => {
    const japanese = wordsIn("ja", "account", ENGLISH, folder);
    expect([japanese.title, japanese.save]).toEqual(["Your account", "Save"]);
    expect(say(japanese.length, { count: 1 }, "ja")).toBe("1 minute");
  });

  it("is kept after the first asking, and made again for another English object", () => {
    const first = wordsIn("de", "account", ENGLISH, folder);
    expect(wordsIn("de", "account", ENGLISH, folder)).toBe(first);
    const other = { title: "Your account" } as const;
    expect(wordsIn("de", "account", other, folder)).toEqual({ title: "Dein Konto" });
  });
});

describe("where a sentence that waits may be shown between the marks", () => {
  it("only on a database made for checking", () => {
    expect(onCheckDatabase("postgresql://localhost:5432/influencer_app_lang_check")).toBe(true);
    expect(onCheckDatabase("postgresql://localhost:5432/influencer_app")).toBe(false);
    expect(onCheckDatabase("postgresql://somewhere/_check_live")).toBe(false);
    expect(onCheckDatabase(undefined)).toBe(false);
    expect(onCheckDatabase("not an address")).toBe(false);
  });

  it("never in an area of emails, which is written down and sent", () => {
    expect(waitingMarkedIn("small", true)).toBe(true);
    expect(waitingMarkedIn("sign-in-emails", true)).toBe(false);
    expect(waitingMarkedIn("small", false)).toBe(false);
  });
});
