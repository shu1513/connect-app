import { describe, expect, it } from "vitest";
import { LANGUAGES } from "./languages";
import { alwaysShown, blanksOf, brokenIn, partsOf, pluralsOf, say, wholeNumberForm } from "./say";

const MINUTES = "{count, plural, one {# minute} other {# minutes}}" as const;

describe("a sentence with blanks", () => {
  it("fills each blank, every time it stands", () => {
    expect(say("To change your email address, write to {supportEmail}.", { supportEmail: "help@connect.example" }, "en")).toBe("To change your email address, write to help@connect.example.");
    expect(say("{name}, this is {name}'s call.", { name: "Sam" }, "en")).toBe("Sam, this is Sam's call.");
    expect(say("{ price } for {minutes} minutes", { price: "$50.00", minutes: 30 }, "en")).toBe("$50.00 for 30 minutes");
  });

  it("an apostrophe is an apostrophe", () => {
    expect(say("The host's answer: {answer}. Don't worry.", { answer: "yes" }, "en")).toBe("The host's answer: yes. Don't worry.");
  });

  it("a sentence with no blank comes back as it is", () => {
    expect(say("Your account", {}, "de")).toBe("Your account");
    expect(say("", {}, "en")).toBe("");
  });

  it("a blank nothing was handed for stays as written", () => {
    const loose: string = "Hello {name}.";
    expect(say(loose, {}, "en")).toBe("Hello {name}.");
  });

  it("a brace that never closes is shown as it is", () => {
    const broken: string = "Hello {name.";
    expect(say(broken, { name: "Sam" }, "en")).toBe("Hello {name.");
  });

  it("a value is put in as it is: nothing in it is read as a blank", () => {
    expect(say("Hello {name}.", { name: "{other} #" }, "en")).toBe("Hello {other} #.");
  });
});

describe("the forms of a word that depend on a number", () => {
  it("English: one and other", () => {
    expect([0, 1, 2, 30].map((count) => say(MINUTES, { count }, "en"))).toEqual(["0 minutes", "1 minute", "2 minutes", "30 minutes"]);
  });

  it("an exact number wins over the form", () => {
    const sentence = "{count, plural, =0 {No calls} one {# call} other {# calls}}" as const;
    expect([0, 1, 5].map((count) => say(sentence, { count }, "en"))).toEqual(["No calls", "1 call", "5 calls"]);
  });

  it("Polish: four forms", () => {
    const sentence = "{count, plural, one {# minuta} few {# minuty} many {# minut} other {# minuty}}";
    expect([1, 2, 5, 22, 25].map((count) => say(sentence, { count }, "pl"))).toEqual(["1 minuta", "2 minuty", "5 minut", "22 minuty", "25 minut"]);
  });

  it("Arabic: six forms", () => {
    const sentence = "{count, plural, zero {صفر} one {واحد} two {اثنان} few {قليل} many {كثير} other {آخر}}";
    expect([0, 1, 2, 3, 11, 100].map((count) => say(sentence, { count }, "ar"))).toEqual(["صفر", "واحد", "اثنان", "قليل", "كثير", "آخر"]);
  });

  it("Japanese: one form", () => {
    const sentence = "{count, plural, other {#分}}";
    expect([1, 30].map((count) => say(sentence, { count }, "ja"))).toEqual(["1分", "30分"]);
  });

  it("the number is written as the language writes it", () => {
    const sentence = "{count, plural, one {# follower} other {# followers}}" as const;
    expect(say(sentence, { count: 12500 }, "en")).toBe("12,500 followers");
    expect(say(sentence, { count: 12500 }, "de")).toBe("12.500 followers");
  });

  it("a form may hold blanks of its own, and words may stand around the plural", () => {
    const sentence = "{name} has {count, plural, one {# call with {host}} other {# calls with {host}}} today." as const;
    expect(say(sentence, { name: "Sam", count: 2, host: "Maya" }, "en")).toBe("Sam has 2 calls with Maya today.");
    expect(say(sentence, { name: "Sam", count: 1, host: "Maya" }, "en")).toBe("Sam has 1 call with Maya today.");
  });

  it("two plurals in one sentence", () => {
    const sentence = "{hours, plural, one {# hour} other {# hours}} {minutes, plural, one {# minute} other {# minutes}}" as const;
    expect(say(sentence, { hours: 1, minutes: 30 }, "en")).toBe("1 hour 30 minutes");
  });

  it("a form the language asks for but the sentence lacks falls back to 'other'", () => {
    expect(say("{count, plural, other {# minut}}", { count: 1 }, "pl")).toBe("1 minut");
  });

  it("a language the phone does not know still gets the 'other' form", () => {
    expect(say(MINUTES, { count: 1 }, "not a language")).toBe("1 minutes");
  });

  it("an English sentence standing in for a translation keeps English forms and English numbers", () => {
    const standIn: string = "{count, plural:en, one {# minute} other {# minutes}}";
    // In French 0 takes the form "one"; the sentence is English, so it must read "0 minutes".
    expect(say(MINUTES, { count: 0 }, "fr")).toBe("0 minute");
    expect([0, 1, 2].map((count) => say(standIn, { count }, "fr"))).toEqual(["0 minutes", "1 minute", "2 minutes"]);
    expect(say(standIn, { count: 1 }, "ja")).toBe("1 minute");
    expect(say("{count, plural:en, one {# follower} other {# followers}}", { count: 12500 }, "de")).toBe("12,500 followers");
  });

  it("a kind of blank it does not know stays as written", () => {
    const odd: string = "{when, date, short}";
    expect(say(odd, { when: 3 }, "en")).toBe("{when, date, short}");
  });

  it("a plural with no number handed over stays as written", () => {
    const loose: string = MINUTES;
    expect(say(loose, {}, "en")).toBe(MINUTES);
  });
});

describe("what the code is made to hand over", () => {
  it("compiles only with the sentence's own blanks", () => {
    // @ts-expect-error the blank "supportEmail" is not handed over
    say("Write to {supportEmail}.", {}, "en");
    // @ts-expect-error a plural's number is a blank too
    say(MINUTES, {}, "en");
    // @ts-expect-error a blank after a plural is still read
    say("{count, plural, one {# call} other {# calls}} with {host}" as const, { count: 1 }, "en");
    // A sentence with no blank needs nothing; a form's own words are not taken for blanks.
    expect(say("Save", {}, "en")).toBe("Save");
    expect(say("{count, plural, one {minute} other {minutes}}" as const, { count: 2 }, "en")).toBe("minutes");
  });

  it("reads the blanks inside a plural's forms, and nothing else there", () => {
    // @ts-expect-error the blank "host" stands inside both forms and is not handed over
    say("{n, plural, one {# call with {host}} other {# calls with {host}}}", { n: 1 }, "en");
    expect(say("{n, plural, one {# call with {host}} other {# calls with {host}}}", { n: 2, host: "Sam" }, "en")).toBe("2 calls with Sam");
    // "many" is a form's own word here, not a blank: this must compile as it stands.
    expect(say("{n, plural, one {with {host}} other {many}}", { n: 1, host: "Sam" }, "en")).toBe("with Sam");
    // @ts-expect-error a blank after a plural is read, also with a space between the plural's last two braces
    say("{n, plural, one {# call} other {# calls} } for {price}", { n: 1 }, "en");
    // @ts-expect-error a blank after a plural with blanks in its forms is read too
    say("{n, plural, one {# call with {host}} other {# calls with {host}}} for {price}", { n: 1, host: "Sam" }, "en");
    // A plural inside a plural.
    // @ts-expect-error the inner plural's number is not handed over
    say("{a, plural, one {one} other {# and {b, plural, one {one more} other {# more}}}}", { a: 2 }, "en");
    expect(say("{a, plural, one {one} other {# and {b, plural, one {one more} other {# more}}}}", { a: 2, b: 3 }, "en")).toBe("2 and 3 more");
  });

  it("a plural's number is a number", () => {
    // @ts-expect-error a word cannot choose a plural's form
    say(MINUTES, { count: "three" }, "en");
    expect(say("{price} for {count, plural, one {# minute} other {# minutes}}", { price: "$50.00", count: 30 }, "en")).toBe("$50.00 for 30 minutes");
  });
});

describe("reading a sentence for the check of the translation files", () => {
  it("the names of its blanks, the plural ones and those inside forms too", () => {
    expect(blanksOf("{name} has {count, plural, one {# call with {host}} other {# calls with {host}}} at {price}.")).toEqual(["name", "count", "host", "price"]);
    expect(blanksOf("Your account")).toEqual([]);
  });

  it("the plurals, with the forms written for each", () => {
    expect(pluralsOf(" {count, plural, =0 {none} one {# minute} other {# minutes with {name}}} ")).toEqual([{ name: "count", forms: ["=0", "one", "other"] }]);
    expect(pluralsOf("{a, plural, one {# x} other {# x and {b, plural, one {y} other {ys}}}} {name}").map((one) => one.name)).toEqual(["a", "b"]);
    expect(pluralsOf("Hello {name}.")).toEqual([]);
  });

  it("what is wrong with its braces: only blanks and well-made plurals are sound", () => {
    expect(brokenIn("Hello {name}, {count, plural, one {# call} other {# calls}}.")).toEqual([]);
    expect(brokenIn("Hello {name.")).toEqual(["a brace does not close"]);
    expect(brokenIn("Hello name}.")).toEqual(["a closing brace has no opening one"]);
    expect(brokenIn("{n, plural, one {# call} other {# calls}}}{")).toEqual(["a closing brace has no opening one", "a brace does not close"]);
    // (A long one is named by its first 40 letters.)
    expect(brokenIn("{n, plurals, one {# call} other {# calls}}")).toEqual(['"{n, plurals, one {# call} other {# calls" is neither a blank nor a plural']);
    expect(brokenIn("Hello {name, date, short}")).toEqual(['"{name, date, short}" is neither a blank nor a plural']);
    expect(brokenIn("{n, plural, one {# call} other {# calls} other {}}")).toEqual(['the form "other" is written twice']);
    expect(brokenIn("{n, plural, one {# call}}")).toEqual(['a plural needs the form "other"']);
    expect(brokenIn("{n, plural, one {# call} lots {# calls} other {x}}")).toEqual(['"lots" is not a plural form']);
    expect(brokenIn("{n, plural, one {# call} and other {# calls}}")).toEqual(['"and other" is not a plural form']);
    expect(brokenIn("{n, plural, one {# call} other {# calls} and more}")).toEqual(["words stand between a plural's forms"]);
    expect(brokenIn("{first name}")).toEqual(['"{first name}" is not a blank']);
    expect(brokenIn("{n, plural, one {a} other {b {x, date}}}")).toEqual(['"{x, date}" is neither a blank nor a plural']);
  });

  it("what is broken is shown as it was written, and never lost", () => {
    const shown = (sentence: string) => say(sentence, { n: 4, name: "Sam" }, "de");
    expect(shown("{n, plurals, one {# Anruf} other {# Anrufe}}")).toBe("{n, plurals, one {# Anruf} other {# Anrufe}}");
    expect(shown("{n, plural, one {# Anruf} other {# Anrufe} other {}}")).toBe("{n, plural, one {# Anruf} other {# Anrufe} other {}}");
    expect(shown("Hallo {name, date, short}")).toBe("Hallo {name, date, short}");
    expect(shown("{n, plural, one {# Anruf} other {# Anrufe}}}{")).toBe("4 Anrufe}{");
  });

  it("the blanks a sentence shows whatever the numbers are", () => {
    expect(alwaysShown("Pay {price} for {n, plural, one {# minute} other {# minutes}}")).toEqual(["price", "n"]);
    expect(alwaysShown("{n, plural, one {# Minute für {price}} other {# Minuten}}")).toEqual(["n"]);
    expect(alwaysShown("{n, plural, one {# Minute für {price}} other {# Minuten für {price}}}")).toEqual(["n", "price"]);
    expect(alwaysShown("{n, plural, =0 {nobody} other {{name} and # more}}")).toEqual(["n"]);
  });
});

describe("a sentence with marked words in it", () => {
  it("is cut at its marks", () => {
    expect(partsOf("By signing up you accept the <terms>Terms of Service</terms> and the <rules>Community Rules</rules>.")).toEqual([
      "By signing up you accept the ",
      { mark: "terms", text: "Terms of Service" },
      " and the ",
      { mark: "rules", text: "Community Rules" },
      ".",
    ]);
  });

  it("a sentence without marks is one part, and a mark that does not close is plain words", () => {
    expect(partsOf("Your account")).toEqual(["Your account"]);
    expect(partsOf("a <b>bold start")).toEqual(["a <b>bold start"]);
    expect(partsOf("")).toEqual([]);
  });
});

describe("the form a whole number takes, written out for the phone apps", () => {
  it("is the browser's own answer, in every language of ours", () => {
    const numbers = [...Array.from({ length: 1300 }, (_, n) => n), 2000, 10_000, 999_999, 1_000_000, 1_000_001, 2_000_000, 3_000_011];
    for (const { code } of LANGUAGES) {
      const rules = new Intl.PluralRules(code);
      for (const n of numbers) expect(`${code} ${n}: ${wholeNumberForm(code, n)}`).toBe(`${code} ${n}: ${rules.select(n)}`);
    }
  });

  it("leaves the rest to the browser: another language, a fraction, a number below zero", () => {
    expect(wholeNumberForm("ru", 3)).toBeNull();
    expect(wholeNumberForm("en", 1.5)).toBeNull();
    expect(wholeNumberForm("en", -1)).toBeNull();
  });

  it("is what a phone without the browser's knowledge says", () => {
    // The phone apps' engine has none.
    const intl = Intl as unknown as { PluralRules?: typeof Intl.PluralRules };
    const real = intl.PluralRules;
    intl.PluralRules = undefined;
    try {
      expect(say("{count, plural, one {# minute} other {# minutes}}", { count: 1 }, "en")).toBe("1 minute");
      expect(say("{count, plural, one {# minuta} few {# minuty} many {# minut} other {# minuty}}", { count: 5 }, "pl")).toBe("5 minut");
      expect(say("{count, plural, one {# minute} other {# minutes}}", { count: 1.5 }, "en")).toBe("1.5 minutes");
    } finally {
      intl.PluralRules = real;
    }
  });
});

describe("what fills a sentence written from the right (plans/171, part 6, rule 6)", () => {
  const KEPT = "\u2068";
  const END = "\u2069";

  it("a name, a price and a time stand between the two unseen signs that keep each together", () => {
    expect(say("مكالمة مع {name} مقابل {price}", { name: "Olive Stone (@olive)", price: "$50.00" }, "ar")).toBe(`مكالمة مع ${KEPT}Olive Stone (@olive)${END} مقابل ${KEPT}$50.00${END}`);
  });

  it("by the sentence's own letters, whatever language is named", () => {
    expect(say("مرحبا {name}", { name: "Lena" }, "en")).toBe(`مرحبا ${KEPT}Lena${END}`);
    expect(say("Hello, {name}", { name: "Lena" }, "ar")).toBe("Hello, Lena");
    expect(say("Hello, {name}", { name: "نور" }, "ar")).toBe("Hello, نور");
  });

  it("a web address is handed over bare, and so is nothing", () => {
    expect(say("افتح {link}", { link: "https://creatorblvd.com/h/olive" }, "ar")).toBe("افتح https://creatorblvd.com/h/olive");
    expect(say("ملاحظة: {note}", { note: "" }, "ar")).toBe("ملاحظة: ");
  });

  it("a blank inside a counted form is kept together too; the count itself is a bare number", () => {
    expect(say("{count, plural, other {# مع {name}}}", { count: 3, name: "Sam" }, "ar")).toBe(`3 مع ${KEPT}Sam${END}`);
  });

  it("a sentence written from the left is filled to the letter as before", () => {
    for (const { code } of LANGUAGES.filter((language) => language.code !== "ar")) {
      expect(say("{name}: {price}", { name: "Olive", price: "$50.00" }, code)).toBe("Olive: $50.00");
    }
  });
});
