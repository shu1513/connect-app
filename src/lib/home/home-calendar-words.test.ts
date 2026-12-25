import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AREAS } from "@/words/areas";
import type { OwnStanding } from "./calendar";
import { HOME_CALENDAR_WORDS, SLOT_STRIP_ENGLISH, callBlockSaid, callTitle, dayHeading, homeCalendarSaid, ownBlockSaid, ownLineSaid, slotStripSaid, stripSaid } from "./home-calendar-words";
import { HOME_WORDS, minutesSaid } from "./home-words";
import { say } from "./say";
import { SEARCH_WORDS } from "./search-words";
import { sentencesOf, translated } from "./translated";
import { requestStandingName, requestWords } from "./words";

// Made-up German: the sentences this file fills, with their words in another order than the English ones. No translation file is read.
const german = translated(HOME_CALENDAR_WORDS, {
  cut: [HOME_CALENDAR_WORDS.cut, "Rund um diese Tage hast du mehr als {most, plural, one {# Gespräch} other {# Gespräche}}; einige fehlen hier."],
  earlier: [HOME_CALENDAR_WORDS.earlier, "{count, plural, one {# früher} other {# früher}}"],
  ownBlock: [HOME_CALENDAR_WORDS.ownBlock, "{name}: Anfrage"],
  "callSaid.booked": [HOME_CALENDAR_WORDS.callSaid.booked, "Von mir gebucht: {name}, {length}, {day} um {time}"],
  "callSaid.hostedFinished": [HOME_CALENDAR_WORDS.callSaid.hostedFinished, "Beendet, von mir geleitet: {name}, {length}, {day} um {time}"],
  "ownSaid.waiting": [HOME_CALENDAR_WORDS.ownSaid.waiting, "{name} hat noch nicht geantwortet: meine Anfrage für {day} um {time}"],
  "ownLine.waiting": [HOME_CALENDAR_WORDS.ownLine.waiting, "Meine Anfrage: wartet auf Antwort"],
  dayToday: [HOME_CALENDAR_WORDS.dayToday, "Heute"],
  dayTomorrow: [HOME_CALENDAR_WORDS.dayTomorrow, "Morgen"],
  callOver: [HOME_CALENDAR_WORDS.callOver, "Ein beendetes Gespräch"],
  ownRowSaid: [HOME_CALENDAR_WORDS.ownRowSaid, "{name}, {when}. {line}."],
  detailsOfCall: [HOME_CALENDAR_WORDS.detailsOfCall, "Mein Gespräch mit {name}: Einzelheiten"],
  stripSaid: [HOME_CALENDAR_WORDS.stripSaid, "{from} bis {to}: die Woche dieser Zeit in deinem Kalender. {count, plural, =0 {Sonst ist in der Woche nichts gebucht.} one {Eine andere Zeit ist in der Woche belegt.} other {# andere Zeiten sind in der Woche belegt.}}"],
});

const when = { day: "Friday, November 20", time: "2:00 PM" };
/** A request as its record has it, for each standing the calendar shows. */
const standings: Array<{ booking: { source: string; stage: string; endedReason: string | null }; name: OwnStanding }> = [
  { booking: { source: "customer", stage: "card", endedReason: null }, name: "card" },
  { booking: { source: "customer", stage: "waiting", endedReason: null }, name: "waiting" },
  { booking: { source: "now", stage: "waiting", endedReason: null }, name: "waiting" },
];

describe('"My calendar" on the home page, as the website and the apps say it (plans/171, piece 2d)', () => {
  it("is an area of its own, and holds sentences only", () => {
    expect(AREAS["home-calendar"]).toBe(HOME_CALENDAR_WORDS);
    const count = (thing: unknown): number => (typeof thing === "string" ? 1 : thing !== null && typeof thing === "object" ? Object.values(thing).reduce((sum: number, one) => sum + count(one), 0) : Number.NaN);
    // Every value is a sentence or an object of sentences: no function, no number.
    expect(count(HOME_CALENDAR_WORDS)).toBe(sentencesOf(HOME_CALENDAR_WORDS).length);
    expect(sentencesOf(HOME_CALENDAR_WORDS)).toHaveLength(50);
  });

  it("never calls a call free, and never names an amount that is nothing", () => {
    for (const { name, english } of sentencesOf(HOME_CALENDAR_WORDS)) {
      expect(english.toLowerCase(), name).not.toMatch(/\bfree\b/);
      expect(english, name).not.toContain("$0.00");
    }
  });

  it("the arrows, the two views and the days that hold nothing read in English as they always did", () => {
    const words = HOME_CALENDAR_WORDS;
    expect([words.weekBefore, words.weekAfter, words.threeBefore, words.threeAfter, words.today]).toEqual(["The week before", "The week after", "The three days before", "The three days after", "Today"]);
    expect([words.showAs, words.calendar, words.list, words.showCalendar, words.showList]).toEqual(["How to show my calls", "Calendar", "List", "Show as a calendar", "Show as a list"]);
    expect(words.loadingDays).toBe("Loading other days…");
    expect(words.nothingBooked).toBe("Nothing booked this week");
    expect(words.noCalls).toBe("No calls in these days.");
    expect(say(words.cut, { most: 500 }, "en")).toBe("You have more than 500 calls around these days, so some are not shown here.");
    // The plain list that stands in for the calendar: one sentence without calls, the same after one more with them.
    expect(words.soon).toBe("The calendar, which shows every week, appears here in a moment. If it does not, scripts (JavaScript) are switched off in your browser, and the calendar needs them.");
    expect(words.soonWithCalls).toBe(`These are your calls of the coming days. ${words.soon}`);
  });

  it("the notes at the edges of the hours count the blocks out of sight", () => {
    const words = HOME_CALENDAR_WORDS;
    for (const count of [1, 2, 11]) {
      expect(say(words.earlier, { count }, "en")).toBe(`${count} earlier`);
      expect(say(words.later, { count }, "en")).toBe(`${count} later`);
      expect(say(words.earlierSaid, { count }, "en")).toBe(`${count} earlier in the day, out of sight. Show.`);
      expect(say(words.laterSaid, { count }, "en")).toBe(`${count} later in the day, out of sight. Show.`);
    }
    expect(say(german.earlier, { count: 2 }, "de")).toBe("2 früher");
  });

  it("a screen reader is told a call's block as before: day, time, length, name, whose call, and whether it is over", () => {
    // What the calendar glued together before this piece, for a call that earned nothing (yet).
    const before = (call: { hosting: boolean; finished: boolean }, length: string, name: string) => [`${when.day}, ${when.time}`, length, name, call.hosting ? "I host" : "I booked", ...(call.finished ? ["finished"] : [])].join(", ");
    for (const hosting of [true, false]) {
      for (const finished of [true, false]) {
        for (const length of [minutesSaid(HOME_WORDS, 30, "en"), "No fixed length"]) {
          expect(callBlockSaid(HOME_CALENDAR_WORDS, { hosting, finished }, { ...when, length, name: "Ben Ortiz" }, "en")).toBe(before({ hosting, finished }, length, "Ben Ortiz"));
        }
      }
    }
    expect(callBlockSaid(HOME_CALENDAR_WORDS, { hosting: false, finished: false }, { ...when, length: "30 minutes", name: "Maya" }, "en")).toBe("Friday, November 20, 2:00 PM, 30 minutes, Maya, I booked");
    // Another language puts the parts in its own order.
    expect(callBlockSaid(german, { hosting: false, finished: false }, { day: "Freitag, 20. November", time: "14:00", length: "30 Minuten", name: "Maya" }, "de")).toBe("Von mir gebucht: Maya, 30 Minuten, Freitag, 20. November um 14:00");
    expect(callBlockSaid(german, { hosting: true, finished: true }, { day: "Freitag, 20. November", time: "14:00", length: "30 Minuten", name: "Ben" }, "de")).toBe("Beendet, von mir geleitet: Ben, 30 Minuten, Freitag, 20. November um 14:00");
    // A length handed as a writer is told the language of the sentence it stands in: English while that sentence waits.
    const lengthIn = (inside: string) => (inside === "de" ? "30 Minuten" : "30 minutes");
    expect(callBlockSaid(german, { hosting: false, finished: false }, { day: "Freitag, 20. November", time: "14:00", length: lengthIn, name: "Maya" }, "de")).toBe("Von mir gebucht: Maya, 30 Minuten, Freitag, 20. November um 14:00");
    expect(callBlockSaid(german, { hosting: true, finished: false }, { ...when, length: lengthIn, name: "Sam" }, "de")).toBe("Friday, November 20, 2:00 PM, 30 minutes, Sam, I host");
  });

  it("the box of a call is headed by what the call is, and its key names the three looks", () => {
    const words = HOME_CALENDAR_WORDS;
    expect(callTitle(words, { hosting: true, finished: false })).toBe("A call I host");
    expect(callTitle(words, { hosting: false, finished: false })).toBe("A call I booked");
    expect(callTitle(words, { hosting: true, finished: true })).toBe("A call that is over");
    expect(callTitle(words, { hosting: false, finished: true })).toBe("A call that is over");
    expect(callTitle(german, { hosting: false, finished: true })).toBe("Ein beendetes Gespräch");
    expect([words.keyHost, words.keyBooked, words.finished, words.keyOwn]).toEqual(["I host", "I booked", "Finished", "My request, not booked yet"]);
    expect([words.seeDetails, words.ownTitle, words.close, words.openNow]).toEqual(["See the details", "A call I asked for", "Close", "Open now"]);
    // The button of a call that is not over, a call's length, "I host this call" and "Open: Emma" are the home page's own.
    expect([HOME_WORDS.openThisCall, HOME_WORDS.hosting, say(HOME_WORDS.openNamed, { name: "Emma" }, "en")]).toEqual(["Open this call", "I host this call", "Open: Emma"]);
    expect(say(words.detailsNamed, { name: "Emma" }, "en")).toBe("Details: Emma");
    expect(say(words.openCall, { name: "Emma" }, "en")).toBe("Open my call with Emma");
    expect(say(words.detailsOfCall, { name: "Emma" }, "en")).toBe("Details of my call with Emma");
    expect(say(german.detailsOfCall, { name: "Emma" }, "de")).toBe("Mein Gespräch mit Emma: Einzelheiten");
  });

  it("the list view heads a day by \"Today\", \"Tomorrow\", or the day's own name", () => {
    const heading = (day: string) => dayHeading(HOME_CALENDAR_WORDS, day, "2026-11-20", "2026-11-21", "Sunday, November 22");
    expect([heading("2026-11-20"), heading("2026-11-21"), heading("2026-11-22")]).toEqual(["Today", "Tomorrow", "Sunday, November 22"]);
    expect(dayHeading(german, "2026-11-21", "2026-11-20", "2026-11-21", "Samstag, 21. November")).toBe("Morgen");
  });

  it("a request the person sent says how it stands as one whole sentence, the same English as before", () => {
    for (const { booking, name } of standings) {
      const english = requestWords(booking);
      expect(requestStandingName(booking)).toBe(name);
      const ask = { standing: name, words: english };
      expect(ownLineSaid(HOME_CALENDAR_WORDS, ask)).toBe(`My request: ${english}`);
      expect(ownBlockSaid(HOME_CALENDAR_WORDS, ask, { ...when, name: "Maya Makes" }, "en")).toBe(`${when.day}, ${when.time}, I asked Maya Makes for a call, ${english}`);
    }
    // A time the host keeps for the person: a card books it (the gathering names this one itself).
    const kept = { standing: "keptCard" as const, words: "card details needed to book it" };
    expect(ownLineSaid(HOME_CALENDAR_WORDS, kept)).toBe("My request: card details needed to book it");
    expect(ownBlockSaid(HOME_CALENDAR_WORDS, kept, { ...when, name: "Maya" }, "en")).toBe("Friday, November 20, 2:00 PM, I asked Maya for a call, card details needed to book it");
    expect(say(HOME_CALENDAR_WORDS.ownBlock, { name: "Maya" }, "en")).toBe("Request: Maya");
    // Each standing has both sentences.
    expect(Object.keys(HOME_CALENDAR_WORDS.ownLine)).toEqual(Object.keys(HOME_CALENDAR_WORDS.ownSaid));
    // Another language: its own sentence, its own order.
    const waiting = { standing: "waiting" as const, words: "waiting for the host's answer" };
    expect(ownLineSaid(german, waiting)).toBe("Meine Anfrage: wartet auf Antwort");
    expect(ownBlockSaid(german, waiting, { day: "Freitag, 20. November", time: "14:00", name: "Maya" }, "de")).toBe("Maya hat noch nicht geantwortet: meine Anfrage für Freitag, 20. November um 14:00");
    expect(say(german.ownBlock, { name: "Maya" }, "de")).toBe("Maya: Anfrage");
    expect(say(german.ownRowSaid, { when: "20. Nov., 14:00", name: "Maya", line: "Meine Anfrage: wartet auf Antwort" }, "de")).toBe("Maya, 20. Nov., 14:00. Meine Anfrage: wartet auf Antwort.");
    expect(say(HOME_CALENDAR_WORDS.ownRowSaid, { when: "Nov 20, 2:00 PM PST", name: "Maya", line: "My request: waiting for the host's answer" }, "en")).toBe("Nov 20, 2:00 PM PST, Maya. My request: waiting for the host's answer.");
  });

  it("a standing with no sentence of its own is said in the server's English words, as it always was", () => {
    // A member's booking whose month is being paid (part 4), and whatever a newer server may name one day.
    const member = { source: "member", stage: "paying", endedReason: null };
    expect(requestStandingName(member)).toBeNull();
    const english = requestWords(member);
    for (const ask of [{ standing: null, words: english }, { words: english }, { standing: "somethingNew" as OwnStanding, words: english }]) {
      expect(ownLineSaid(german, ask)).toBe(`My request: ${english}`);
      expect(ownBlockSaid(german, ask, { ...when, name: "Maya" }, "de")).toBe(`${when.day}, ${when.time}, I asked Maya for a call, ${english}`);
    }
    // A request that has ended is never on the calendar, and has no name here.
    for (const stage of ["declined", "passed_over", "ran_out", "taken_back"]) expect(requestStandingName({ source: "customer", stage, endedReason: null })).toBeNull();
    // A name that is a word of every object ("constructor") is not a standing.
    expect(ownLineSaid(HOME_CALENDAR_WORDS, { standing: "constructor" as OwnStanding, words: english })).toBe(`My request: ${english}`);
  });

  it("the small week beside a request tells a screen reader what it always did", () => {
    // What the picture glued together before this piece.
    const before = (from: string, to: string, inWeek: number, atOnce: boolean) =>
      `The week of this time in your calendar, ${from} to ${to}. ${inWeek === 0 ? "Nothing else is booked that week." : inWeek === 1 ? "One other time is taken that week." : `${inWeek} other times are taken that week.`}${atOnce ? " Part of the time asked for is already taken." : ""}`;
    for (const count of [0, 1, 2, 5, 21]) for (const taken of [false, true]) expect(stripSaid(SLOT_STRIP_ENGLISH, { from: "Dec 6", to: "Dec 12", count }, taken)).toBe(before("Dec 6", "Dec 12", count, taken));
    expect(stripSaid(SLOT_STRIP_ENGLISH, { from: "Dec 6", to: "Dec 12", count: 1 }, true)).toBe("The week of this time in your calendar, Dec 6 to Dec 12. One other time is taken that week. Part of the time asked for is already taken.");
    // A page hands it its reader's language and the two sentences, and nothing else of the area.
    const said = slotStripSaid("de", german);
    expect(Object.keys(said.words).sort()).toEqual(["stripSaid", "stripSaidTaken"]);
    expect(stripSaid(said, { from: "6. Dez.", to: "12. Dez.", count: 0 }, false)).toBe("6. Dez. bis 12. Dez.: die Woche dieser Zeit in deinem Kalender. Sonst ist in der Woche nichts gebucht.");
    expect(stripSaid(said, { from: "6. Dez.", to: "12. Dez.", count: 3 }, false)).toBe("6. Dez. bis 12. Dez.: die Woche dieser Zeit in deinem Kalender. 3 andere Zeiten sind in der Woche belegt.");
    const strip = readFileSync("src/components/slot-strip.tsx", "utf8");
    for (const used of ["stripSaid(said,", "said = SLOT_STRIP_ENGLISH", "weekStartFor(said.language,"]) expect(strip, used).toContain(used);
    expect(readFileSync("src/app/page.tsx", "utf8")).toContain('said={slotStripSaid(language, words(language, "home-calendar"))}');
  });

  it("is handed to a screen with its reader's language, four sentences of the home page, and the search page's name", () => {
    const said = homeCalendarSaid("de", german, HOME_WORDS, SEARCH_WORDS);
    expect(said.language).toBe("de");
    expect(said.calendar).toBe(german);
    expect(said.row).toEqual({ minutes: HOME_WORDS.minutes, hosting: "I host this call", openNamed: "Open: {name}", openThisCall: "Open this call" });
    expect(said.findHost).toBe("Find a host");
  });

  it("the website's and the apps' files read these sentences in the reader's language", () => {
    const page = readFileSync("src/app/page.tsx", "utf8");
    expect(page).toContain('said={homeCalendarSaid(language, words(language, "home-calendar"), said, search)}');
    const web = readFileSync("src/components/calls-calendar.tsx", "utf8");
    for (const used of ["words.weekBefore", "words.threeAfter", "words.today", "words.showAs", "words.calendar", "words.list", "say(words.cut,", "words.soonWithCalls", "words.soon", "words.nothingBooked", "said.findHost", "words.keyHost", "words.keyBooked", "words.finished", "words.keyOwn", "words.noCalls", "dayHeading(words,", "callBlockSaid(words,", "callTitle(words,", "ownBlockSaid(words,", "ownLineSaid(words,", "say(words.ownBlock,", "words.seeDetails", "said.row.openThisCall", "words.ownTitle", "close={words.close}", "say(words.earlier,", "say(words.laterSaid,", "weekStartFor(language,"]) expect(web, used).toContain(used);
    const row = readFileSync("src/components/call-row.tsx", "utf8");
    for (const used of ["minutesSaid(said.row,", "said.row.hosting", "said.calendar.openNow", "said.calendar.finished", "said.calendar.detailsNamed", "said.row.openNamed"]) expect(row, used).toContain(used);
    // The apps: the calendar, a call's row (the Calls place draws it too), and the door that names a request's standing.
    const app = readFileSync("mobile/src/home/calendar.tsx", "utf8");
    for (const used of ['useWords("home-calendar")', 'useWords("home")', 'useWords("search").title', "words.threeBefore", "words.threeAfter", "words.today", "words.loadingDays", "words.showCalendar", "words.showList", "words.calendar", "words.list", "say(words.cut,", "words.nothingBooked", "words.keyHost", "words.keyBooked", "words.finished", "words.keyOwn", "words.noCalls", "dayHeading(words,", "callBlockSaid(words,", "callTitle(words,", "ownBlockSaid(words,", "ownLineSaid(words,", "say(words.ownBlock,", "say(words.ownRowSaid,", "words.seeDetails", "home.openThisCall", "words.ownTitle", "close={words.close}"]) expect(app, used).toContain(used);
    const appRow = readFileSync("mobile/src/home/call-row.tsx", "utf8");
    for (const used of ['useWords("home-calendar")', "lengthOf(call, home, language)", "home.hosting", "words.openNow", "words.finished", "words.detailsOfCall", "words.openCall"]) expect(appRow, used).toContain(used);
    expect(readFileSync("src/lib/app-door/home.ts", "utf8")).toContain("standing: ask.standing");
    // No sentence of the area is still written into a screen. (What only a host reads there waits for part 3.)
    // (Looked for in the code alone: the notes in these files quote the sentences they are about.)
    const code = (file: string) => file.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const [file, text] of [["calls-calendar.tsx", code(web)], ["call-row.tsx", code(row)], ["mobile calendar.tsx", code(app)], ["mobile call-row.tsx", code(appRow)]] as const) {
      for (const { name, english } of sentencesOf(HOME_CALENDAR_WORDS)) {
        // "I host" and "I booked" are written once more, in what a screen reader is told of a call that earned
        // something: that label is a host's and stays English as a whole (part 3).
        if (name === "keyHost" || name === "keyBooked") continue;
        // A whole sentence, as a text or between two tags. One with a blank would be written with the value in its
        // place: looked for by its words before the first blank, where those are long enough to be nobody else's.
        const whole = !english.includes("{");
        const written = english.split("{")[0];
        if (whole) expect(text.includes(`"${english}"`) || text.includes(`>${english}<`), `${file}: ${name}`).toBe(false);
        else if (written.length >= 12) expect(text.includes(`"${written}`) || text.includes(`\`${written}`), `${file}: ${name}`).toBe(false);
      }
    }
  });
});
