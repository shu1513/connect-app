import { describe, expect, it } from "vitest";
import { LANGUAGES } from "./languages";
import { faultsOf, faultsOfEnglish, formsNeeded, pluralsOf } from "./translation-rules";

const MINUTES = "{count, plural, one {# minute} other {# minutes}}";

describe("the plural forms a translation must write out", () => {
  it("as each language has them", () => {
    expect(formsNeeded("de")).toEqual(["one"]);
    expect(formsNeeded("ja")).toEqual([]);
    expect(formsNeeded("ko")).toEqual([]);
    expect(formsNeeded("zh-Hans")).toEqual([]);
    expect(formsNeeded("id")).toEqual([]);
    expect(formsNeeded("pl").sort()).toEqual(["few", "many", "one"]);
    expect(formsNeeded("cs").sort()).toEqual(["few", "one"]);
    expect(formsNeeded("ro").sort()).toEqual(["few", "one"]);
    expect(formsNeeded("ar").sort()).toEqual(["few", "many", "one", "two", "zero"]);
  });

  it("the form for a million is not asked of French, Spanish, Italian or Portuguese", () => {
    for (const language of ["fr", "es", "it", "pt-BR", "pt-PT"] as const) expect(formsNeeded(language)).toEqual(["one"]);
  });

  it("every language of ours is known to this computer", () => {
    for (const { code } of LANGUAGES) expect(Intl.PluralRules.supportedLocalesOf([code])).toEqual([code]);
  });
});

describe("a sound translation", () => {
  it("has the same blanks, wherever they stand", () => {
    expect(faultsOf("de", "Write to {supportEmail}, {name}.", "{name}, schreibe an {supportEmail}.")).toEqual([]);
    expect(faultsOf("de", "Write to {supportEmail}.", "Schreibe an {email}.")[0]).toContain("the blanks differ");
    expect(faultsOf("de", "Write to {supportEmail}.", "Schreibe uns.")[0]).toContain("the blanks differ");
    expect(faultsOf("de", "Save", "Speichern {x}")[0]).toContain("the blanks differ");
  });

  it("writes each plural with the forms its language has", () => {
    expect(faultsOf("de", MINUTES, "{count, plural, one {# Minute} other {# Minuten}}")).toEqual([]);
    expect(faultsOf("ja", MINUTES, "{count, plural, other {#分}}")).toEqual([]);
    expect(faultsOf("pl", MINUTES, "{count, plural, one {# minuta} few {# minuty} many {# minut} other {# minuty}}")).toEqual([]);
    expect(faultsOf("pl", MINUTES, "{count, plural, one {# minuta} other {# minut}}")).toEqual(['the forms for {count} lack "few", which pl has', 'the forms for {count} lack "many", which pl has']);
    expect(faultsOf("de", MINUTES, "{count, plural, one {# Minute}}")).toEqual(['the forms for {count} lack "other"']);
    expect(faultsOf("de", MINUTES, "{count, plural, one {# Minute} few {x} other {# Minuten}}")).toEqual(['the forms for {count} have "few", which de does not have']);
  });

  it("may name an exact number, and keeps a plural a plural", () => {
    expect(faultsOf("de", MINUTES, "{count, plural, =0 {keine Minute} one {# Minute} other {# Minuten}}")).toEqual([]);
    expect(faultsOf("de", MINUTES, "{count} Minuten")).toEqual(["a number that chooses a form in English must choose one in the translation too, and no other"]);
  });

  it("keeps the marks, closes its braces and is not empty", () => {
    expect(faultsOf("de", "Accept the <terms>Terms</terms>.", "Akzeptiere die <terms>Bedingungen</terms>.")).toEqual([]);
    expect(faultsOf("de", "Accept the <terms>Terms</terms>.", "Akzeptiere die Bedingungen.")[0]).toContain("the marks differ");
    expect(faultsOf("de", "Hello {name}.", "Hallo {name.")).toContain("a brace does not close");
    expect(faultsOf("de", "Save", " ")).toEqual(["the translation is empty"]);
    expect(faultsOf("de", "", "")).toEqual([]);
  });

  it("never carries the mark of an English stand-in", () => {
    expect(faultsOf("fr", MINUTES, "{count, plural:en, one {# minute} other {# minutes}}")).toContain('"plural:" with a language is never written by hand');
  });
});

describe("an English sentence in the code", () => {
  it("closes its braces and writes a plural with one and other", () => {
    expect(faultsOfEnglish(MINUTES)).toEqual([]);
    expect(faultsOfEnglish("The host's answer to {name}")).toEqual([]);
    expect(faultsOfEnglish("{count, plural, other {# minutes}}")).toEqual(['the forms for {count} need "one" and "other"']);
    expect(faultsOfEnglish("Hello {name")).toEqual(["a brace does not close"]);
  });
});

describe("the plurals of a sentence", () => {
  it("are all found, inside a form too", () => {
    expect(pluralsOf("{a, plural, one {# x} other {# x and {b, plural, one {y} other {ys}}}} {name}").map((one) => one.name)).toEqual(["a", "b"]);
    expect(pluralsOf("Hello {name}.")).toEqual([]);
  });
});
