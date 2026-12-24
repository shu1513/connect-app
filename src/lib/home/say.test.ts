import { describe, expect, it } from "vitest";
import { blanksOf, formsOf, partsOf, say } from "./say";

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
});

describe("reading a sentence for the check of the translation files", () => {
  it("the names of its blanks, the plural ones and those inside forms too", () => {
    expect(blanksOf("{name} has {count, plural, one {# call with {host}} other {# calls with {host}}} at {price}.")).toEqual(["name", "count", "host", "price"]);
    expect(blanksOf("Your account")).toEqual([]);
  });

  it("the forms of a plural", () => {
    expect(formsOf(" one {# minute} other {# minutes} ")).toEqual({ one: "# minute", other: "# minutes" });
    expect(formsOf("=0 {none} other {{name}}")).toEqual({ "=0": "none", other: "{name}" });
    expect(formsOf("one {# minute} other")).toBeNull();
    expect(formsOf("")).toBeNull();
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
