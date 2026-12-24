import { describe, expect, it } from "vitest";
import { saidAgain } from "./said-again";
import { translated } from "./translated";

const ENGLISH = {
  unblocked: "Unblocked. You can have calls with each other again.",
  connect: "Connect Google Calendar",
  remove: 'Now remove "{app}" in Apple\'s Calendar too.',
  hello: "Welcome, {name}.",
  calls: "{n, plural, one {# call} other {# calls}}",
  link: "Our <privacy>Privacy Policy</privacy>.",
} as const;
const GERMAN = translated(ENGLISH, {
  unblocked: [ENGLISH.unblocked, "Entsperrt. Ihr könnt wieder miteinander telefonieren."],
  connect: [ENGLISH.connect, "Google Kalender verbinden"],
  remove: [ENGLISH.remove, "Entferne „{app}“ jetzt auch in Apples Kalender."],
  hello: [ENGLISH.hello, "Willkommen, {name}."],
  calls: [ENGLISH.calls, "{n, plural, one {# Anruf} other {# Anrufe}}"],
});

describe("a sentence that arrives as finished English, said again in the reader's language", () => {
  // (A count among the values a page always fills in must not make a counted sentence one of the fixed texts.)
  const again = saidAgain([[ENGLISH, GERMAN]], { app: "Creator Blvd", n: 1 }, "de");

  it("one of the page's own sentences, to the letter, is said in the language", () => {
    expect(again("Unblocked. You can have calls with each other again.")).toBe("Entsperrt. Ihr könnt wieder miteinander telefonieren.");
    expect(again("Connect Google Calendar")).toBe("Google Kalender verbinden");
  });

  it("a blank the page always fills the same way is filled on both sides", () => {
    expect(again('Now remove "Creator Blvd" in Apple\'s Calendar too.')).toBe("Entferne „Creator Blvd“ jetzt auch in Apples Kalender.");
    expect(again('Now remove "Another App" in Apple\'s Calendar too.')).toBe('Now remove "Another App" in Apple\'s Calendar too.');
  });

  it("anything else is shown as it came: another text, a sentence with a person's name or a count in it", () => {
    for (const text of ["Your photo was removed.", "unblocked. you can have calls with each other again.", "Welcome, {name}.", "Welcome, Ann.", "1 call", ""]) expect(again(text), text).toBe(text);
  });

  it("a sentence that has no translation yet is said in English, and in English everything stays as it is", () => {
    expect(again("Our <privacy>Privacy Policy</privacy>.")).toBe("Our <privacy>Privacy Policy</privacy>.");
    const english = saidAgain([[ENGLISH, ENGLISH]], { app: "Creator Blvd" }, "en");
    for (const text of ["Connect Google Calendar", 'Now remove "Creator Blvd" in Apple\'s Calendar too.', "Something else."]) expect(english(text)).toBe(text);
  });

  it("of two areas with the same English sentence, the first says it", () => {
    const other = translated(ENGLISH, { connect: [ENGLISH.connect, "Anders"] });
    expect(saidAgain([[ENGLISH, GERMAN], [ENGLISH, other]], {}, "de")("Connect Google Calendar")).toBe("Google Kalender verbinden");
  });
});
