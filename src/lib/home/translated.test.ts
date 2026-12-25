import { describe, expect, it } from "vitest";
import { say } from "./say";
import { fromTheLeft, markedEnglish, sentencesOf, shownWaiting, translated, type Translations, waitingIn } from "./translated";

const ENGLISH = {
  title: "Your account",
  save: "Save",
  emailChange: "To change your email address, write to {supportEmail}.",
  limits: { nameMin: 2 },
  rules: [
    { key: "recording", title: "No recording" },
    { key: "scam", title: "No scams" },
  ],
  stillBuiltInCode: (name: string) => `Hello ${name}`,
} as const;

const GERMAN: Translations = {
  title: ["Your account", "Dein Konto"],
  emailChange: ["To change your email address, write to {supportEmail}.", "Um deine E-Mail-Adresse zu ändern, schreibe an {supportEmail}."],
  "rules.0.title": ["No recording", "Keine Aufnahmen"],
  // Made from an English sentence that has since been changed.
  "rules.1.title": ["No tricks", "Keine Tricks"],
};

describe("an object of English sentences in another language", () => {
  it("a sentence is translated where a translation made from exactly this English exists", () => {
    const german = translated(ENGLISH, GERMAN);
    expect(german.title).toBe("Dein Konto");
    expect(german.rules[0].title).toBe("Keine Aufnahmen");
  });

  it("a sentence with no translation stays English", () => {
    expect(translated(ENGLISH, GERMAN).save).toBe("Save");
  });

  it("a sentence whose English was changed since stays English: never an old rule in another language", () => {
    expect(translated(ENGLISH, GERMAN).rules[1].title).toBe("No scams");
  });

  it("an English sentence that stands in says that its plural forms are English ones", () => {
    const english = { length: "{count, plural, one {# minute} other {# minutes}}", both: "{a, plural, one {#} other {#}} and {b,plural,other {#}} of {name}" } as const;
    const french = translated(english, {});
    expect(french.length).toBe("{count, plural:en, one {# minute} other {# minutes}}");
    expect(french.both).toBe("{a, plural:en, one {#} other {#}} and {b,plural:en,other {#}} of {name}");
    expect(say(french.length, { count: 0 }, "fr")).toBe("0 minutes");
    // A translation is not marked: its forms are the language's own.
    const real = translated(english, { length: [english.length, "{count, plural, one {# minute} other {# minutes}}"] });
    expect(say(real.length, { count: 0 }, "fr")).toBe("0 minute");
    expect(markedEnglish("We talk about plural forms, {name}.")).toBe("We talk about plural forms, {name}.");
  });

  it("what is not a sentence is handed on as it is", () => {
    const german = translated(ENGLISH, GERMAN);
    expect(german.limits.nameMin).toBe(2);
    // A key is a sentence like any other to this file; it simply has no translation.
    expect(german.rules[0].key).toBe("recording");
    expect(german.stillBuiltInCode("Sam")).toBe("Hello Sam");
  });

  it("the English object is not touched, and with no translations the copy equals it", () => {
    const copy = translated(ENGLISH, {});
    expect({ ...copy, stillBuiltInCode: null }).toEqual({ ...ENGLISH, stillBuiltInCode: null });
    expect(copy).not.toBe(ENGLISH);
    expect(ENGLISH.title).toBe("Your account");
  });

  it("the blanks of a translated sentence are filled as the English one's are", () => {
    const german = translated(ENGLISH, GERMAN);
    expect(say(german.emailChange, { supportEmail: "hilfe@connect.example" }, "de")).toBe("Um deine E-Mail-Adresse zu ändern, schreibe an hilfe@connect.example.");
  });
});

describe("what a round of translating has to write", () => {
  it("every sentence by its name", () => {
    expect(sentencesOf(ENGLISH).map((one) => one.name)).toEqual(["title", "save", "emailChange", "rules.0.key", "rules.0.title", "rules.1.key", "rules.1.title"]);
  });

  it("the sentences with no translation, and those whose English changed, with what they were", () => {
    expect(waitingIn({ title: ENGLISH.title, save: ENGLISH.save, rules: [{ title: "No recording" }, { title: "No scams" }] }, GERMAN)).toEqual([
      { name: "save", english: "Save" },
      { name: "rules.1.title", english: "No scams", was: { english: "No tricks", translation: "Keine Tricks" } },
    ]);
  });

  it("nothing waits when every sentence has its translation", () => {
    expect(waitingIn({ title: ENGLISH.title }, GERMAN)).toEqual([]);
  });
});

describe("sentences that wait for a translation, marked for a test server", () => {
  const ENGLISH = { title: "Your account", save: "Save", minutes: "{n, plural, one {# minute} other {# minutes}}", rows: ["One", "Two"] } as const;
  const pairs = { title: ["Your account", "Dein Konto"], save: ["Keep", "Behalten"], "rows.1": ["Two", "Zwei"] } as const;

  it("a translated sentence stays as it is; one that waits stands between the marks", () => {
    expect(translated(ENGLISH, pairs, true)).toEqual({ title: "Dein Konto", save: "‹Save›", minutes: "‹{n, plural:en, one {# minute} other {# minutes}}›", rows: ["‹One›", "Zwei"] });
  });

  it("nothing is marked unless it is asked for", () => {
    expect(translated(ENGLISH, pairs)).toEqual(translated(ENGLISH, pairs, false));
    expect(translated(ENGLISH, pairs).save).toBe("Save");
    expect(shownWaiting("Home")).toBe("‹Home›");
  });
});

describe("a sentence that waits in English on a screen read from the right (plans/171, part 6, rule 5)", () => {
  const english = { home: "Home", none: "Nothing booked this week.", minutes: "{count, plural, one {# minute} other {# minutes}}", empty: "", sign: "·", rows: ["First.", "Second."] } as const;
  const pairs: Translations = { home: ["Home", "الرئيسية"] };
  const FROM = "\u2066";
  const END = "\u2069";

  it("stands between the two unseen signs; a translated one stands bare", () => {
    const words = translated(english, pairs, false, true);
    expect(words.home).toBe("الرئيسية");
    expect(words.none).toBe(`${FROM}Nothing booked this week.${END}`);
    expect(words.rows).toEqual([`${FROM}First.${END}`, `${FROM}Second.${END}`]);
  });

  it("a sentence with no letter is left alone: an empty one stays empty", () => {
    const words = translated(english, pairs, false, true);
    expect(words.empty).toBe("");
    expect(words.sign).toBe("·");
    expect(fromTheLeft("")).toBe("");
  });

  it("the sentence itself is unchanged between the signs, so it still tells that it waits, and still counts in English", () => {
    const words = translated(english, pairs, false, true);
    expect(words.none.includes(markedEnglish(english.none))).toBe(true);
    expect(words.minutes.includes(markedEnglish(english.minutes))).toBe(true);
    expect(say(words.minutes, { count: 1 }, "ar")).toBe(`${FROM}1 minute${END}`);
    expect(say(words.minutes, { count: 3 }, "ar")).toBe(`${FROM}3 minutes${END}`);
  });

  it("a test server's marks stand inside the signs", () => {
    expect(translated(english, pairs, true, true).none).toBe(`${FROM}‹Nothing booked this week.›${END}`);
  });

  it("a language read from the left gets no sign at all", () => {
    const words = translated(english, {}, false);
    expect(JSON.stringify(words)).not.toMatch(/[\u2066-\u2069]/);
  });
});
