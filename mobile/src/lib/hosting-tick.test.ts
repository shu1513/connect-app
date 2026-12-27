import { readFileSync } from "node:fs";
import path from "node:path";
import { isHosting } from "./hosting-rules";
import { pressParts, pressSaid, readSaid, tickSaid } from "./hosting-tick";
import { wordsIn } from "./words";

const one = [{ name: "host-agreement", title: "Host Agreement", version: "2026-11-20", href: "/host-agreement?version=2026-11-20" }];
const two = [...one, { name: "identity-check-notice", title: "Identity Check Notice", version: "2026-12-01", href: "/identity-check-notice?version=2026-12-01" }];
const START = "I have read and accept the";

describe("the line above the button that accepts, with no tick (plans/181, part 2)", () => {
  const ONE = 'By pressing "{button}" you agree to the <first>Host Agreement</first>.';
  const TWO = 'By pressing "{button}" you agree to the <first>Host Agreement</first> and the <second>Identity Check Notice</second>.';
  it("the server's sentence, with the app's own button and each document's own name", () => {
    expect(pressSaid({ pressWhole: ONE }, "Create my host profile", one)).toBe('By pressing "Create my host profile" you agree to the Host Agreement.');
    expect(pressSaid({ pressWhole: TWO }, "Save", two)).toBe('By pressing "Save" you agree to the Host Agreement and the Identity Check Notice.');
    // A translation may put the button and the documents anywhere: each place still stands for its own document.
    expect(pressSaid({ pressWhole: "<second>x</second> und <first>y</first>: mit „{button}“ stimmst du zu." }, "Speichern", two)).toBe("Identity Check Notice und Host Agreement: mit „Speichern“ stimmst du zu.");
  });
  it("nothing to draw it from: a server from before, a sentence that leaves a document or the button out, or a button with no words", () => {
    expect(pressSaid({}, "Save", one)).toBeNull();
    expect(pressSaid({ pressWhole: null }, "Save", one)).toBeNull();
    expect(pressSaid({ pressWhole: 7 as unknown as string }, "Save", one)).toBeNull();
    expect(pressSaid({ pressWhole: ONE }, "Save", two)).toBeNull();
    expect(pressSaid({ pressWhole: TWO }, "Save", one)).toBeNull();
    expect(pressSaid({ pressWhole: "By pressing the button you agree to the <first>Host Agreement</first>." }, "Save", one)).toBeNull();
    expect(pressSaid({ pressWhole: 'By pressing "{button}" or "{button}" you agree to the <first>Host Agreement</first>.' }, "Save", one)).toBeNull();
    expect(pressSaid({ pressWhole: ONE }, " ", one)).toBeNull();
    // The button's place inside a mark would be dropped with the mark's own words: the line would not name the button.
    expect(pressSaid({ pressWhole: "<first>By pressing {button} you agree to the Host Agreement</first>." }, "Save", one)).toBeNull();
    expect(pressSaid({ pressWhole: 'By pressing "{but<first>{button}</first>ton}" you agree.' }, "Save", one)).toBeNull();
    // A document with no title would leave a gap in the line.
    expect(pressSaid({ pressWhole: ONE }, "Save", [{ ...one[0], title: " " }])).toBeNull();
    expect(pressSaid({ pressWhole: 'By pressing "{button}" you agree to the <first>a</first> and the <second>b</second>.' }, "Save", [one[0], { ...two[1], title: "" }])).toBeNull();
    expect(pressSaid({ pressWhole: ONE }, "Save", [])).toBeNull();
  });

  it("the same line in its parts: each document's place, where the screen draws the name as the link", () => {
    expect(pressParts({ pressWhole: ONE }, "Create my host profile", one)).toEqual(['By pressing "Create my host profile" you agree to the ', { document: 0 }, "."]);
    expect(pressParts({ pressWhole: TWO }, "Save", two)).toEqual(['By pressing "Save" you agree to the ', { document: 0 }, " and the ", { document: 1 }, "."]);
    // Null exactly when the sentence is: nothing is drawn as a line that the button's spoken words do not say.
    for (const [form, button, documents] of [[{}, "Save", one], [{ pressWhole: ONE }, " ", one], [{ pressWhole: ONE }, "Save", two], [{ pressWhole: "<first>By pressing {button} you agree</first>." }, "Save", one]] as const) {
      expect(pressParts(form, button, documents)).toBeNull();
      expect(pressSaid(form, button, documents)).toBeNull();
    }
  });
});

describe("the tick for the Host Agreement in the app (plans/171, piece 3c)", () => {
  it("the server's whole sentence is said, each document's own name at its place", () => {
    expect(tickSaid({ tick: START, tickWhole: "I have read and accept the <first>Host Agreement</first>." }, one)).toBe("I have read and accept the Host Agreement.");
    expect(tickSaid({ tick: START, tickWhole: "I have read and accept the <first>Host Agreement</first>, <second>Identity Check Notice</second>." }, two)).toBe("I have read and accept the Host Agreement, Identity Check Notice.");
    // Another language, another order: a marked place is that place's document, whatever stands inside the mark.
    expect(tickSaid({ tick: START, tickWhole: "<second>etwas anderes</second> und <first>noch etwas</first> habe ich gelesen." }, two)).toBe("Identity Check Notice und Host Agreement habe ich gelesen.");
  });

  it("a server from before the piece, or a sentence that does not mark every document once: the beginning and the names, as before", () => {
    expect(tickSaid({ tick: START }, one)).toBe("I have read and accept the Host Agreement.");
    expect(tickSaid({ tick: START, tickWhole: null }, two)).toBe("I have read and accept the Host Agreement, Identity Check Notice.");
    expect(tickSaid({ tick: START, tickWhole: "I have read and accept the <first>Host Agreement</first>." }, two)).toBe("I have read and accept the Host Agreement, Identity Check Notice.");
    expect(tickSaid({ tick: START, tickWhole: "I have read and accept everything." }, one)).toBe("I have read and accept the Host Agreement.");
  });

  it("the link that opens a document says the server's words, or the English ones for a server from before the piece", () => {
    expect(readSaid({ ...one[0], read: "Host Agreement lesen" })).toBe("Host Agreement lesen");
    expect(readSaid(one[0])).toBe("Read the Host Agreement");
    expect(readSaid({ ...one[0], read: "" })).toBe("Read the Host Agreement");
  });
});

describe("the Hosting screen's own words (the area \"hosting\")", () => {
  const screen = readFileSync(path.join(__dirname, "../app/hosting/index.tsx"), "utf8");

  it("the screen says none of its rows in English of its own", () => {
    // As a button's or a link's words, as a heading, or inside a choice of two labels: never typed here any more.
    for (const words of ["Hosting", "Verify who I am", "Getting paid", "Available hours", "My host profile", "Change my profile", "Apply to host", "About hosting", "None yet.", "My accounts", "How to connect an account", "About my photo", "Change or remove my photo", "Choose a photo", "Requests for calls", "Getting paid: my payout account", "My earnings", "Save"]) {
      for (const typed of [`label="${words}"`, `>${words}<`, `? "${words}"`, `: "${words}"`]) expect(screen).not.toContain(typed);
    }
    expect(screen).not.toContain("We could not tell");
    expect(screen).not.toContain("address: /h/");
    for (const piece of ['useWords("hosting")', 'useWords("frame").hosting', 'useWords("following").save', 'useWords("booking").confirmId.button', 'useWords("hosting").jump.paid', 'useWords("host-profile")', 'useWords("app").notKnown', "tickSaid(page.form, agreements)", "readSaid(one)"]) expect(screen).toContain(piece);
  });

  it("the words it reads are the English it has always said", () => {
    const own = wordsIn("en", "hosting");
    expect([own.requests, own.app.hours, own.jump.paid, own.app.payouts, own.app.earnings]).toEqual(["Requests for calls", "Available hours", "Getting paid", "Getting paid: my payout account", "My earnings"]);
    expect([wordsIn("en", "frame").hosting, wordsIn("en", "following").save, wordsIn("en", "booking").confirmId.button, wordsIn("en", "app").notKnown]).toEqual(["Hosting", "Save", "Verify who I am", "We could not tell whether that was saved. Look at what the screen shows now."]);
  });

  it("an answer with the new fields is whole, and so is one without them", () => {
    const hosting = {
      paused: null,
      start: { title: "Getting started", intro: "…", onWebsite: "…", steps: [{ key: "profile", done: false, words: "Fill in your profile.", line: "1. Fill in your profile.", note: null, where: "profile" }] },
      agreements: [{ ...one[0], read: "Read the Host Agreement" }],
      coming: [],
      box: null,
      seller: { question: "?", choices: [{ value: "private", label: "Private" }], hint: "…", chosen: null },
      profile: null,
      form: { intro: "…", tick: START, tickWhole: "I have read and accept the <first>Host Agreement</first>.", forGood: "…", name: { min: 2, max: 50, hint: "…", start: "Hana" }, handle: { min: 3, max: 30, hint: "…" }, about: { max: 300 }, countries: [{ value: "US", label: "United States" }], countryHint: "…", languages: [{ value: "en", label: "English" }], languagesMost: 2, languagesNone: "…", price: { label: "Price", start: "20.00", notes: [] } },
      rules: { cancel: { title: "…", intro: "…", choices: [{ minutes: 0, label: "Any time" }], chosen: 0, save: "Save rule" }, verified: { title: "…", label: "…", hint: "…", on: false } },
      accounts: null,
      photo: null,
    };
    expect(isHosting(hosting)).toBe(true);
    const older = { ...hosting, agreements: one, start: { ...hosting.start, steps: [{ key: "profile", done: false, words: "Fill in your profile.", note: null, where: "profile" }] }, form: { ...hosting.form, tickWhole: undefined } };
    expect(isHosting(older)).toBe(true);
  });
});
