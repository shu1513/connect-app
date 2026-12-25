import { describe, expect, it } from "vitest";
import { NOT_ANSWERED, PASSED_OVER, TIME_TAKEN } from "@/lib/booking/rules";
import { weekFor, weekLabel, type WeekDay } from "@/lib/follows/week-rules";
import { AREAS } from "@/words/areas";
import { aroundWhen, canEnterParts, greetingSaid, HOME_WORDS, minutesSaid, noCallWords, openTimesSaid, seeAllSaid, setAsideSaid } from "./home-words";
import { countdownWords, notHeldWords } from "./rules";
import { say } from "./say";
import { SMALL_WORDS } from "./small-words";
import { sentencesOf, translated } from "./translated";
import { requestEndedSaid, requestWords } from "./words";

// Made-up German: the sentences this file fills, with their words in another order than the English ones.
const german = translated(HOME_WORDS, {
  helloName: [HOME_WORDS.helloName, "{name}, hallo"],
  hello: [HOME_WORDS.hello, "Hallo"],
  minutes: [HOME_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"],
  canEnter: [HOME_WORDS.canEnter, "<b>{when}</b> kannst du eintreten"],
  inClock: [HOME_WORDS.inClock, "{clock} von jetzt an"],
  keeping: [HOME_WORDS.keeping, "<when></when> wird für dich freigehalten"],
  setAside: [HOME_WORDS.setAside, "<when></when> hat <b>{name}</b> nur für dich freigehalten"],
  waitingForCard: [HOME_WORDS.waitingForCard, "Die Karte von {name} ist noch nicht bestätigt"],
  seeAllCount: [HOME_WORDS.seeAllCount, "Alle {count} ansehen"],
  openTimes: [HOME_WORDS.openTimes, "{days}: freie Zeiten"],
  list: [HOME_WORDS.list, "{next} und {before}"],
  "ended.declined": [HOME_WORDS.ended.declined, "Die Gastgeberin konnte nicht"],
});

describe("the home page's sentences (plans/171, piece 2c)", () => {
  it("are an area of their own, and hold sentences only", () => {
    expect(AREAS.home).toBe(HOME_WORDS);
    const count = (thing: unknown): number => (typeof thing === "string" ? 1 : thing !== null && typeof thing === "object" ? Object.values(thing).reduce((sum: number, one) => sum + count(one), 0) : Number.NaN);
    // Every value is a sentence or an object of sentences: no function, no number.
    expect(count(HOME_WORDS)).toBe(sentencesOf(HOME_WORDS).length);
  });

  it("greets by the first name, and without one", () => {
    expect(greetingSaid(HOME_WORDS, "Sam", "en")).toBe("Hello, Sam");
    expect(greetingSaid(HOME_WORDS, "", "en")).toBe("Hello");
    expect(greetingSaid(german, "Sam", "de")).toBe("Sam, hallo");
    expect(greetingSaid(german, "", "de")).toBe("Hallo");
  });

  it("says a call's length in minutes, never in hours", () => {
    expect(minutesSaid(HOME_WORDS, 30, "en")).toBe("30 minutes");
    expect(minutesSaid(HOME_WORDS, 75, "en")).toBe("75 minutes");
    expect(minutesSaid(HOME_WORDS, 1, "en")).toBe("1 minute");
    expect(minutesSaid(german, 1, "de")).toBe("1 Minute");
    // A sentence that waits for its translation is English, with English forms, whatever the reader's language.
    expect(minutesSaid(translated(HOME_WORDS, {}), 0, "fr")).toBe("0 minutes");
  });

  it("says that no call is coming: nothing to a new person, no invitation to a paused one", () => {
    expect(noCallWords(HOME_WORDS, false)).toBe("You have no call coming up. Find a host to ask for one.");
    expect(noCallWords(HOME_WORDS, true)).toBeNull();
    expect(noCallWords(HOME_WORDS, false, true)).toBe("You have no call coming up.");
    expect(noCallWords(HOME_WORDS, true, true)).toBe("You have no call coming up.");
  });

  it("says the countdown as one sentence, its time left in the large letters", () => {
    const days = countdownWords(SMALL_WORDS, 3 * 86_400 + 5, "en")!;
    expect(canEnterParts(HOME_WORDS, days, "en")).toEqual(["You can enter ", { bold: "in 3 days" }]);
    const clock = countdownWords(SMALL_WORDS, 9 * 60 + 5, "en")!;
    expect(clock.everySecond).toBe(true);
    expect(canEnterParts(HOME_WORDS, clock, "en")).toEqual(["You can enter ", { bold: "in 9:05" }]);
    // Another order: the large letters first.
    expect(canEnterParts(german, clock, "de")).toEqual([{ bold: "9:05 von jetzt an" }, " kannst du eintreten"]);
  });

  it("says the other sentences of the next call's card word for word", () => {
    expect(say(HOME_WORDS.startsIn, { clock: "1:36" }, "en")).toBe("The call starts in 1:36.");
    expect(say(HOME_WORDS.startWas, { ago: "3 minutes ago" }, "en")).toBe("The booked start was 3 minutes ago.");
    expect(say(HOME_WORDS.opensBefore, { minutes: 5 }, "en")).toBe("The room opens 5 minutes before the start.");
    expect(notHeldWords(german, true, "Ivy", "de")).toEqual({ title: "Die Karte von Ivy ist noch nicht bestätigt", small: HOME_WORDS.nobodyCanEnter, button: null });
  });

  it("says the rows of the two lists word for word", () => {
    expect(say(HOME_WORDS.openNamed, { name: "Emma" }, "en")).toBe("Open: Emma");
    expect(say(HOME_WORDS.asksToMove, { name: "Ben Ortiz" }, "en")).toBe("Ben Ortiz asks to move this call");
    expect(say(HOME_WORDS.availableNow, { name: "Maya Chen" }, "en")).toBe("Maya Chen is available now");
    expect(say(HOME_WORDS.hideAvailableNow, { name: "Maya Chen" }, "en")).toBe('Hide "Maya Chen is available now"');
    // What the phone apps say for someone who listens to the screen.
    expect(say(HOME_WORDS.openCallWith, { name: "Emma" }, "en")).toBe("Open: my call with Emma");
    expect(say(HOME_WORDS.openRequestTo, { name: "Emma", when: "Dec 29, 4:00 PM" }, "en")).toBe("Open: my request to Emma, Dec 29, 4:00 PM");
    expect(say(HOME_WORDS.finishRequestTo, { name: "Emma" }, "en")).toBe("Finish: my request to Emma");
    expect(say(HOME_WORDS.stepNamed, { step: "Cancel request", name: "Emma", about: "Dec 29, 4:00 PM" }, "en")).toBe("Cancel request: Emma, Dec 29, 4:00 PM");
    expect(say(HOME_WORDS.named, { name: "Maya Chen", label: "Available now" }, "en")).toBe("Maya Chen. Available now");
  });

  it("cuts a sentence around its moment, for the phone apps to write the moment between the two", () => {
    expect(aroundWhen(HOME_WORDS.keeping)).toEqual({ before: "Keeping ", after: " for you" });
    expect(aroundWhen(HOME_WORDS.cannotDo)).toEqual({ before: "Cannot do ", after: "." });
    expect(aroundWhen(german.keeping)).toEqual({ before: "", after: " wird für dich freigehalten" });
    // A sentence with no moment stands whole before it.
    expect(aroundWhen(HOME_WORDS.proposed)).toEqual({ before: "Proposed another time", after: "" });
  });

  it("says a time a host set aside as one sentence in parts, her name in bold", () => {
    const at = "2026-12-29T16:00:00.000Z";
    expect(setAsideSaid(HOME_WORDS, "Jordan Lee", at, "en")).toEqual({ before: " set aside ", after: " just for you", said: [{ bold: "Jordan Lee" }, " set aside ", { time: at }, " just for you"] });
    // Another order: the moment first, her name in the middle.
    expect(setAsideSaid(german, "Jordan Lee", at, "de").said).toEqual([{ time: at }, " hat ", { bold: "Jordan Lee" }, " nur für dich freigehalten"]);
    // An app built on the row's first day writes name, `before`, moment, `after`: the English halves, in every language.
    expect(setAsideSaid(german, "Jordan Lee", at, "de")).toMatchObject({ before: " set aside ", after: " just for you" });
    // A name with a brace or a mark in it is shown as it is, never read as part of the sentence.
    expect(setAsideSaid(HOME_WORDS, "{x} <b>Al</b>", at, "en").said[0]).toEqual({ bold: "{x} <b>Al</b>" });
  });

  it('says the way to all followed hosts: "See all", with the number when not every host is shown', () => {
    expect(seeAllSaid(HOME_WORDS, 7, 5, "en")).toBe("See all 7");
    expect(seeAllSaid(HOME_WORDS, 3, 3, "en")).toBe("See all");
    expect(seeAllSaid(german, 7, 5, "de")).toBe("Alle 7 ansehen");
  });

  it("names a week's open days for a screen reader", () => {
    expect(openTimesSaid(HOME_WORDS, ["Thu", "Sat"], "en")).toBe("Open times: Thu, Sat");
    expect(openTimesSaid(HOME_WORDS, ["Thu"], "en")).toBe("Open times: Thu");
    expect(openTimesSaid(HOME_WORDS, ["Mon", "Thu", "Sat"], "en")).toBe("Open times: Mon, Thu, Sat");
    expect(openTimesSaid(german, ["Do", "Sa"], "de")).toBe("Sa und Do: freie Zeiten");
    const week: WeekDay[] = [
      { day: "2026-12-24", letter: "T", name: "Thu", open: true },
      { day: "2026-12-25", letter: "F", name: "Fri", open: false },
      { day: "2026-12-26", letter: "S", name: "Sat", open: true },
    ];
    // With the words handed over, and without them (the Following page, piece 2f): the same English.
    expect(weekLabel(week, HOME_WORDS, "en")).toBe("Open times: Thu, Sat");
    expect(weekLabel(week)).toBe("Open times: Thu, Sat");
    // (The days' names are the ones the week was read with; here they are English.)
    expect(weekFor(week, german, "de")?.label).toBe("Sat und Thu: freie Zeiten");
    expect(weekFor(undefined, german, "de")).toBeNull();
  });
});

describe('how a request that got a "no" ended, in its row of "My requests"', () => {
  const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
  const sources = ["customer", "now", "kept", "member"];
  const stages = ["declined", "passed_over", "ran_out", "taken_back", "card", "waiting", "paying", "something else"];
  const reasons = [null, TIME_TAKEN, NOT_ANSWERED, ...Object.values(PASSED_OVER), "declined by the host"];

  it("is in English what the row always said: the request's standing, with a capital letter", () => {
    for (const source of sources) for (const stage of stages) for (const endedReason of reasons) expect(requestEndedSaid(HOME_WORDS, { source, stage, endedReason })).toBe(capital(requestWords({ source, stage, endedReason })));
  });

  it("says the four ways such a request ends word for word", () => {
    expect(requestEndedSaid(HOME_WORDS, { source: "customer", stage: "declined", endedReason: "declined by the host" })).toBe("The host could not take it");
    expect(requestEndedSaid(HOME_WORDS, { source: "customer", stage: "passed_over", endedReason: PASSED_OVER.anotherRequest })).toBe("The host is no longer available at that time");
    expect(requestEndedSaid(HOME_WORDS, { source: "customer", stage: "ran_out", endedReason: NOT_ANSWERED })).toBe("Ended without an answer");
    expect(requestEndedSaid(HOME_WORDS, { source: "customer", stage: "declined", endedReason: PASSED_OVER.memberTime })).toBe("The member time for it was no longer there");
  });

  it("looks the sentence up in the reader's language; the stored reason stays English", () => {
    expect(requestEndedSaid(german, { source: "customer", stage: "declined", endedReason: "declined by the host" })).toBe("Die Gastgeberin konnte nicht");
    // One with no translation yet stays English.
    expect(requestEndedSaid(german, { source: "customer", stage: "ran_out", endedReason: NOT_ANSWERED })).toBe("Ended without an answer");
  });
});
