import { readdirSync, readFileSync } from "fs";
import path from "path";
import { BUNDLED } from "./bundled-words";
import { APP_AREAS, wordsIn, type AppArea } from "./words";
import { APP_WORDS } from "../../../src/lib/home/app-words";
import { LANGUAGES } from "../../../src/lib/home/languages";
import { partsOf } from "../../../src/lib/home/say";
import { SIGN_IN_WORDS } from "../../../src/lib/home/sign-in-words";

const WORDS = path.resolve(__dirname, "../../../src/words");
const areas = Object.keys(APP_AREAS) as AppArea[];

describe("the translations the app carries with it (plans/171, piece 1c)", () => {
  // The bundler needs each file named outright (bundled-words.ts). This holds that list against the folder, both
  // ways round: a language or an area added there cannot be left out here, and nothing is listed that is not there.
  it("are exactly the files of the app's own areas in the website's folder, for every language", () => {
    const onDisk: Record<string, string[]> = {};
    for (const language of readdirSync(WORDS, { withFileTypes: true })) {
      if (!language.isDirectory()) continue;
      const files = readdirSync(path.join(WORDS, language.name)).filter((file) => file.endsWith(".json")).map((file) => file.slice(0, -".json".length)).filter((area) => (areas as string[]).includes(area));
      if (files.length > 0) onDisk[language.name] = files.sort();
    }
    expect(Object.fromEntries(Object.entries(BUNDLED).map(([language, files]) => [language, Object.keys(files).sort()]))).toEqual(onDisk);
  });

  it("each is the very file on the disk, not a copy", () => {
    for (const [language, files] of Object.entries(BUNDLED)) for (const [area, kept] of Object.entries(files)) expect(kept).toEqual(JSON.parse(readFileSync(path.join(WORDS, language, `${area}.json`), "utf8")));
  });
});

describe("the app's own sentences in a language", () => {
  it("English is the list in the code itself", () => {
    for (const area of areas) expect(wordsIn("en", area)).toBe(APP_AREAS[area]);
  });

  it("German: the app's own sentences and the website's, each translated", () => {
    const app = wordsIn("de", "app");
    expect(app.back).toBe("Zurück");
    expect(app.tryAgain).toBe("Noch einmal versuchen");
    expect(app.paused).toHaveLength(APP_WORDS.paused.length);
    expect(app.paused[0]).toContain("Dein Konto ist pausiert.");
    expect(wordsIn("de", "sign-in").signIn).toBe("Anmelden");
    expect(wordsIn("de", "frame").signOut).not.toBe("Sign out");
    expect(wordsIn("de", "door").not_signed_in).toBe("Bitte melde dich an.");
  });

  it("nothing of the app's own area is left in English in German", () => {
    const german = wordsIn("de", "app");
    const flat = (words: object) => Object.values(words).flat() as string[];
    const same = flat(APP_WORDS).filter((sentence, at) => flat(german)[at] === sentence);
    // "Hosting" is the same word in German. The two after it are of the places at the bottom (plans/171, piece 2b),
    // which wait for the founder's "translate": the round that translates them takes them off this list.
    // (The first screen's line was reworded on 29 December 2026, "creators you follow": it waits for that round too.)
    expect(same).toEqual(["Private one-on-one video calls with creators you follow.", "Hosting", "Search", "Messages are not available in the app right now."]);
  });

  it("an area that is not translated yet is said in English in every language (plans/171, part 2)", () => {
    expect(wordsIn("de", "small").justNow).toBe("just now");
    expect(wordsIn("de", "zones").names.losAngeles).toBe("Pacific Time (Los Angeles)");
    // The names of the two screens about a host's money, which the app says while the server's answer is on its way (piece 4h): what those screens always said.
    expect(wordsIn("en", "dispute-titles")).toEqual({ dispute: "A bank dispute", owed: "Money owed back" });
    expect(wordsIn("de", "dispute-titles")).toEqual({ dispute: "A bank dispute", owed: "Money owed back" });
    // A counted sentence that stands in for a translation counts the English way.
    expect(wordsIn("fr", "small").minutesAgo).toBe("{minutes, plural:en, one {# minute} other {# minutes}} ago");
    // The Search screen, a host's card and "Suggested hosts" (piece 2b).
    expect(wordsIn("de", "search").title).toBe("Find a host");
    expect(wordsIn("de", "host-card").pricePer15).toBe("{price} per 15 minutes");
    expect(wordsIn("fr", "suggested").showMore).toBe("Show {count, plural:en, one {# more} other {# more}}");
    // "My calendar" on the home screen (piece 2d): a counted sentence counts the English way there too.
    expect(wordsIn("de", "home-calendar").nothingBooked).toBe("Nothing booked this week");
    expect(wordsIn("fr", "home-calendar").cut).toBe("You have more than {most, plural:en, one {# call} other {# calls}} around these days, so some are not shown here.");
    // The places at the bottom: two are the website's top bar's words, and "My calls" is the list's own name (plans/177); they wait too.
    expect([wordsIn("de", "frame").home, wordsIn("de", "frame").messages, wordsIn("de", "app").placeSearch, wordsIn("de", "call").myCalls]).toEqual(["Home", "Messages", "Search", "My calls"]);
    expect(wordsIn("de", "app").account).not.toBe("Account");
    // The screen of one request (piece 2i).
    expect([wordsIn("de", "request").takeBack, wordsIn("de", "request").app.notYours]).toEqual(["Cancel request", "There is no request here, or it is not yours."]);
    // The identity check's own screen (piece 3g): what the app says by itself there.
    expect(wordsIn("de", "id-check").app).toEqual({ tickFirst: "Please tick the box first.", notOpened: "The page for the check could not be opened on this phone. Please try again." });
    // The photo screen (piece 3f): its title before the server has answered, and the question before "Remove".
    expect([wordsIn("de", "photo").title, wordsIn("de", "photo").app.removeAsk, wordsIn("fr", "photo").app.applyFirst]).toEqual(["My photo", "Remove your photo?", "You can choose a photo here once you have applied to host."]);
  });

  it("a language the app carries nothing for, or an unknown one, is English", () => {
    expect(wordsIn("bg", "app")).toEqual(APP_WORDS);
    expect(wordsIn("nothing", "sign-in")).toEqual(SIGN_IN_WORDS);
  });

  it("since the first round of translating, the app carries all its areas of that round in each of the 24 languages", () => {
    const others = LANGUAGES.map((language) => language.code).filter((code) => code !== "en");
    expect(Object.keys(BUNDLED).sort()).toEqual([...others].sort());
    // The areas that parts 2, 3 and 4 moved wait for the founder's "translate": they have no file yet, in any language. The
    // round that translates one takes it off this list: until then the check below fails, which is the reminder.
    const waiting: string[] = [
      "small",
      "zones",
      "host-card",
      "search",
      "suggested",
      "host-page",
      "open-times",
      "following",
      "notify",
      "home",
      "booking",
      "cards",
      "request",
      "home-calendar",
      "call",
      "we-talked",
      "room",
      "ended",
      "share-link",
      "time",
      "lists",
      "person",
      "id-check",
      "propose-form",
      "hosting",
      "host-profile",
      "accounts",
      "hours",
      "hours-grid",
      "kept-time",
      "host-requests",
      "invite",
      "available-now",
      "photo",
      "payouts",
      "country",
      "home-host",
      "reminders",
      "host-calendar",
      "people",
      "notes",
      "insights",
      "feed",
      "posts",
      "app-pieces",
      "connection",
      "connection-terms",
      "membership-app",
      "dispute-titles",
      "messages",
      "host-membership-app",
      "member-book-app",
      "safety-app",
      "phone-notice-app",
    ];
    for (const code of others) {
      expect(Object.keys(BUNDLED[code]).sort()).toEqual(areas.filter((area) => !waiting.includes(area)).sort());
      expect(wordsIn(code, "app").back).not.toBe(APP_WORDS.back);
      expect(wordsIn(code, "sign-in").signIn).not.toBe(SIGN_IN_WORDS.signIn);
    }
  });

  it("the sentences a screen draws with a link inside keep their mark in every language the app carries", () => {
    for (const language of ["en", ...Object.keys(BUNDLED)]) {
      const words = wordsIn(language, "sign-in");
      for (const [name, mark] of [["newHere", "create"], ["haveAccount", "signIn"], ["privacy", "privacy"]] as const) {
        expect(partsOf(words[name]).filter((part) => typeof part !== "string").map((part) => (part as { mark: string }).mark)).toEqual([mark]);
      }
    }
  });
});
