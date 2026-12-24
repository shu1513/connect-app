import { describe, expect, it } from "vitest";
import { LANGUAGES } from "./languages";
import { faultsOf, faultsOfEnglish, formsNeeded, roundInto } from "./translation-rules";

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
    expect(faultsOf("de", MINUTES, "{count, plural, one {# Minute}}")).toContain('a plural needs the form "other"');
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
    expect(faultsOf("de", "Hello {name}.", "Hallo {name}}.")).toEqual(["a closing brace has no opening one"]);
    expect(faultsOf("de", "Save", " ")).toEqual(["the translation is empty"]);
    expect(faultsOf("de", "", "")).toEqual([]);
  });

  it("never carries the mark of an English stand-in", () => {
    expect(faultsOf("fr", MINUTES, "{count, plural:en, one {# minute} other {# minutes}}")).toContain('"plural:" with a language is never written by hand');
  });
});

describe("a translation the filler could not read is never sound (Astra, 24 December 2026)", () => {
  const CALLS = "{n, plural, one {# call} other {# calls}}";

  it("a misspelt plural, a form written twice, a kind of blank there is not, stray braces", () => {
    expect(faultsOf("de", CALLS, "{n, plurals, one {# Anruf} other {# Anrufe}}")).not.toEqual([]);
    expect(faultsOf("de", CALLS, "{n, plural, one {# Anruf} other {# Anrufe} other {}}")).toContain('the form "other" is written twice');
    expect(faultsOf("de", "Hello {name}", "Hallo {name, date, short}")).not.toEqual([]);
    expect(faultsOf("de", CALLS, "{n, plural, one {# Anruf} other {# Anrufe}}}{")).not.toEqual([]);
  });

  it("a blank that English always shows is not lost for some numbers", () => {
    const english = "Pay {price} for {n, plural, one {# minute} other {# minutes}}";
    expect(faultsOf("de", english, "{n, plural, one {# Minute für {price}} other {# Minuten}}")).toEqual(["{price} is always shown in English, and in the translation only for some numbers"]);
    expect(faultsOf("de", english, "{n, plural, one {# Minute für {price}} other {# Minuten für {price}}}")).toEqual([]);
    expect(faultsOf("de", english, "{price} für {n, plural, one {# Minute} other {# Minuten}}")).toEqual([]);
  });
});

describe("languages with fewer or more plural forms than English (CodeRabbit, 24 December 2026)", () => {
  it("a plural inside a plural may be written fewer times, or more often", () => {
    const english = "{a, plural, one {{b, plural, one {one} other {many}}} other {{b, plural, one {one} other {many}}}}";
    expect(faultsOf("ja", english, "{a, plural, other {{b, plural, other {個}}}}")).toEqual([]);
    expect(faultsOf("ja", english, "{a, plural, other {個}}")).toEqual(["the blanks differ: English has {a}, {b}, the translation has {a}", "a number that chooses a form in English must choose one in the translation too, and no other"]);
  });

  it("a link that English always shows is not lost for some numbers, and may stand in every form", () => {
    const english = "Read the <terms>terms</terms>: {n, plural, one {# call} other {# calls}}";
    expect(faultsOf("de", english, "{n, plural, one {<terms>Bedingungen</terms>: # Anruf} other {# Anrufe}}")).toEqual(["<terms> is always shown in English, and in the translation only for some numbers"]);
    expect(faultsOf("de", english, "{n, plural, one {<terms>Bedingungen</terms>: # Anruf} other {<terms>Bedingungen</terms>: # Anrufe}}")).toEqual([]);
    expect(faultsOf("de", english, "<terms>Bedingungen</terms>: {n, plural, one {# Anruf} other {# Anrufe}}")).toEqual([]);
  });

  it("but a link does not stand twice where a reader of English meets it once", () => {
    const english = "<terms>terms</terms>: {n, plural, one {# call} other {# calls}}";
    expect(faultsOf("de", english, "{n, plural, one {<terms>A</terms> <terms>B</terms>: # Anruf} other {<terms>A</terms>: # Anrufe}}")).toEqual(["<terms> stands more often in the translation than in English"]);
    expect(faultsOf("de", english, "<terms>A</terms> <terms>B</terms>: {n, plural, one {# Anruf} other {# Anrufe}}")).toEqual(["<terms> stands more often in the translation than in English"]);
    // Two links in English, two in the translation.
    expect(faultsOf("de", "<a>one</a> and <a>two</a>", "<a>eins</a> und <a>zwei</a>")).toEqual([]);
  });
});

describe("an English sentence in the code", () => {
  it("closes its braces and writes a plural with one and other", () => {
    expect(faultsOfEnglish(MINUTES)).toEqual([]);
    expect(faultsOfEnglish("The host's answer to {name}")).toEqual([]);
    expect(faultsOfEnglish("{count, plural, other {# minutes}}")).toEqual(['the forms for {count} need "one" and "other"']);
    expect(faultsOfEnglish("Hello {name")).toEqual(["a brace does not close"]);
    expect(faultsOfEnglish("{count, plural, one {# minute}}")).toEqual(['a plural needs the form "other"']);
  });
});

describe("a round's translations, worked into a file", () => {
  const ENGLISH = { title: "Your account", deadline: "48 hours", length: "{count, plural, one {# minute} other {# minutes}}", limits: { nameMax: 50 } };

  it("each translation is filed with the English sentence it was made from, in the order of the code", () => {
    const worked = roundInto("de", ENGLISH, {}, { deadline: ["48 hours", "48 Stunden"], title: ["Your account", "Dein Konto"] });
    expect(worked).toEqual({ wrong: [], written: 2, pairs: [["title", "Your account", "Dein Konto"], ["deadline", "48 hours", "48 Stunden"]] });
  });

  it("a translation of a sentence that has changed since is refused, never filed under the new one", () => {
    // Handed out as "24 hours", translated, and the code says "48 hours" by the time it is handed in.
    const worked = roundInto("de", ENGLISH, {}, { deadline: ["24 hours", "24 Stunden"] });
    expect(worked.wrong).toEqual(['"deadline": the English sentence has changed since this was translated; translate today\'s sentence']);
    expect(worked.pairs).toEqual([]);
  });

  it("what the round did not touch is kept as it was, also while it waits; what left the code is dropped", () => {
    const before = { title: ["Your account", "Dein Konto"], deadline: ["24 hours", "24 Stunden"], gone: ["Old", "Alt"] } as const;
    const worked = roundInto("de", ENGLISH, before, { length: [ENGLISH.length, "{count, plural, one {# Minute} other {# Minuten}}"] });
    expect(worked.wrong).toEqual([]);
    expect(worked.pairs.map(([name, , translation]) => `${name}=${translation}`)).toEqual(["title=Dein Konto", "deadline=24 Stunden", "length={count, plural, one {# Minute} other {# Minuten}}"]);
    expect(roundInto("de", ENGLISH, before, undefined)).toEqual({ wrong: [], written: 0, pairs: [["title", "Your account", "Dein Konto"], ["deadline", "24 hours", "24 Stunden"]] });
  });

  it("refuses what is not a pair, a name that is not in the code, and a translation that is not sound", () => {
    expect(roundInto("de", ENGLISH, {}, { title: "Dein Konto" }).wrong).toEqual(['"title": must be [the English sentence, the translation]']);
    expect(roundInto("de", ENGLISH, {}, { nothing: ["x", "y"] }).wrong).toEqual(['"nothing": no such sentence in the code']);
    expect(roundInto("de", ENGLISH, {}, { length: [ENGLISH.length, "{count} Minuten"] }).wrong[0]).toContain('"length": ');
    expect(roundInto("de", ENGLISH, {}, ["title"]).wrong[0]).toContain("must hold one object");
    // A name the object itself has, such as "constructor", is no sentence.
    expect(roundInto("de", ENGLISH, {}, { constructor: ["x", "y"] }).wrong).toEqual(['"constructor": no such sentence in the code']);
  });
});
