import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AREAS } from "@/words/areas";
import { CARDS_WORDS } from "./cards-words";
import {
  HOST_CALENDAR_WORDS,
  askBlockSaid,
  askSaid,
  askTitleSaid,
  earnedBlockParts,
  earnedCallSaid,
  earnedSaidName,
  hostCalendarSaid,
  insideHostSaid,
  keptLineSaid,
  keptSaid,
  reminderSaid,
  reminderSaidName,
  weekLine,
} from "./host-calendar-words";
import { HOME_WORDS } from "./home-words";
import { REMINDER_WORDS } from "./reminder-words";
import { say } from "./say";
import type { SentencePart } from "./sentence-parts";
import { markedEnglish, sentencesOf, shownWaiting, translated } from "./translated";

// An amount in US dollars as the totals carry it since plans/182, part 12: one sum, and none for nothing.
const usd = (cents: number) => (cents === 0 ? [] : [{ currency: "usd", cents }]);

// Made-up German: the sentences this file fills, with their words in another order than the English ones. No translation file is read.
const german = translated(HOST_CALENDAR_WORDS, {
  askBlock: [HOST_CALENDAR_WORDS.askBlock, "{count, plural, one {# Anfrage} other {# Anfragen}}"],
  askTitle: [HOST_CALENDAR_WORDS.askTitle, "{count, plural, one {Auf meine Antwort wartet # Anfrage} other {Auf meine Antwort warten # Anfragen}}"],
  askSaid: [HOST_CALENDAR_WORDS.askSaid, "{count, plural, one {# Anfrage wartet} other {# Anfragen warten}} auf meine Antwort: {day} um {time}"],
  keptBlock: [HOST_CALENDAR_WORDS.keptBlock, "{name}: reserviert"],
  keptSaid: [HOST_CALENDAR_WORDS.keptSaid, "Für {name} halte ich eine Zeit frei: {day} um {time}"],
  keptLine: [HOST_CALENDAR_WORDS.keptLine, "Für {name} freigehalten, {minutes, plural, one {# Minute} other {# Minuten}}: niemand sonst kann diese Zeit buchen."],
  noteBlock: [HOST_CALENDAR_WORDS.noteBlock, "{name}: Notiz"],
  noteSaid: [HOST_CALENDAR_WORDS.noteSaid, "Für {day}: meine Notiz über {name}"],
  noteHead: [HOST_CALENDAR_WORDS.noteHead, "{day} · Notiz über {name}"],
  reminderSaid: [HOST_CALENDAR_WORDS.reminderSaid, "{day}: Erinnerung"],
  reminderNamedSaid: [HOST_CALENDAR_WORDS.reminderNamedSaid, "{day}: Erinnerung an {mark}"],
  earnedBlock: [HOST_CALENDAR_WORDS.earnedBlock, "{name} <b>{amount}</b>"],
  earnedBlockSoFar: [HOST_CALENDAR_WORDS.earnedBlockSoFar, "{name}, bisher <b>{amount}</b>"],
  earnedSaid: [HOST_CALENDAR_WORDS.earnedSaid, "{amount} verdient, beendet, von mir geleitet: {name}, {length}, {day} um {time}"],
  "week.earnedScheduled": [HOST_CALENDAR_WORDS.week.earnedScheduled, "Diese Woche: <b>{scheduled}</b> geplant, <b>{earned}</b> verdient, {calls, plural, one {# Gespräch} other {# Gespräche}}"],
  "week.hosted": [HOST_CALENDAR_WORDS.week.hosted, "Diese Woche: {calls, plural, one {# Gespräch geleitet} other {# Gespräche geleitet}}"],
  "days.scheduled": [HOST_CALENDAR_WORDS.days.scheduled, "<b>{scheduled}</b> geplant, {calls, plural, one {# Gespräch} other {# Gespräche}}: {days, plural, one {dieser # Tag} other {diese # Tage}}"],
  fromShown: [HOST_CALENDAR_WORDS.fromShown, "Aus den gezeigten Gesprächen: <line></line>"],
  allTime: [HOST_CALENDAR_WORDS.allTime, "<b>{amount}</b> verdient, insgesamt"],
});

const when = { day: "Friday, November 20", time: "2:00 PM" };
const text = (parts: SentencePart[] | null | undefined) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "")).join("");
const week = { days: 7, holdsToday: true };

describe('what only a host reads on "My calendar" (plans/171, part 3, piece 3s)', () => {
  it("is an area of its own, added after the areas that were there, and holds sentences only", () => {
    expect(AREAS["host-calendar"]).toBe(HOST_CALENDAR_WORDS);
    const names = Object.keys(AREAS);
    expect(names.slice(names.indexOf("host-calendar"), names.indexOf("host-calendar") + 3)).toEqual(["host-calendar", "dated-notes", "dated-note-refusals"]);
    const count = (thing: unknown): number => (typeof thing === "string" ? 1 : thing !== null && typeof thing === "object" ? Object.values(thing).reduce((sum: number, one) => sum + count(one), 0) : Number.NaN);
    // 22 sentences of the blocks, boxes and marks, twelve of the line over the days, the tail and "All time".
    expect(count(HOST_CALENDAR_WORDS)).toBe(36);
    expect(sentencesOf(HOST_CALENDAR_WORDS)).toHaveLength(36);
  });

  it("English is, word for word, what the two calendars wrote by hand until this piece", () => {
    // `requestsWords(count)`: "1 request", "{n} requests"; over its box `${requestsWords(count)} waiting for my answer`.
    expect(askBlockSaid(HOST_CALENDAR_WORDS, 1, "en")).toBe("1 request");
    expect(askBlockSaid(HOST_CALENDAR_WORDS, 3, "en")).toBe("3 requests");
    expect(askTitleSaid(HOST_CALENDAR_WORDS, 1, "en")).toBe("1 request waiting for my answer");
    expect(askTitleSaid(HOST_CALENDAR_WORDS, 2, "en")).toBe("2 requests waiting for my answer");
    // `${day}, ${time}, ${count} waiting for my answer`.
    expect(askSaid(HOST_CALENDAR_WORDS, { ...when, count: 1 }, "en")).toBe("Friday, November 20, 2:00 PM, 1 request waiting for my answer");
    expect(askSaid(HOST_CALENDAR_WORDS, { ...when, count: 3 }, "en")).toBe("Friday, November 20, 2:00 PM, 3 requests waiting for my answer");
    expect(HOST_CALENDAR_WORDS.answerOnPage).toBe("Answer on the requests page");
    expect(HOST_CALENDAR_WORDS.keyAsk).toBe("Waiting for my answer");
    // A time she keeps: `Kept: {firstName}`, `${day}, ${time}, a time I am keeping for ${name}`, and the box.
    expect(say(HOST_CALENDAR_WORDS.keptBlock, { name: "Ben" }, "en")).toBe("Kept: Ben");
    expect(keptSaid(HOST_CALENDAR_WORDS, { ...when, name: "Ben Okafor" }, "en")).toBe("Friday, November 20, 2:00 PM, a time I am keeping for Ben Okafor");
    expect(HOST_CALENDAR_WORDS.keptTitle).toBe("A time I am keeping");
    expect(keptLineSaid(HOST_CALENDAR_WORDS, 30, "Ben Okafor", "en")).toBe("30 minutes, kept for Ben Okafor: nobody else can book this time. You can remove it under “Available hours”.");
    // (An hour and a half was written in minutes too: the line never said "1 hour 30 minutes".)
    expect(keptLineSaid(HOST_CALENDAR_WORDS, 90, "Ben Okafor", "en")).toBe("90 minutes, kept for Ben Okafor: nobody else can book this time. You can remove it under “Available hours”.");
    expect(HOST_CALENDAR_WORDS.openHours).toBe("Open Available hours");
    expect(HOST_CALENDAR_WORDS.keyKept).toBe("Kept for one person");
    // Her notes: `Note: {firstName}`, `My note about ${name} for ${day}`, "My note", `Note about {name} · {day}`.
    expect(say(HOST_CALENDAR_WORDS.noteBlock, { name: "Sam" }, "en")).toBe("Note: Sam");
    expect(say(HOST_CALENDAR_WORDS.noteSaid, { name: "Sam Lee", day: when.day }, "en")).toBe("My note about Sam Lee for Friday, November 20");
    expect(HOST_CALENDAR_WORDS.noteTitle).toBe("My note");
    expect(say(HOST_CALENDAR_WORDS.noteHead, { name: "Sam Lee", day: when.day }, "en")).toBe("Note about Sam Lee · Friday, November 20");
    // Her reminders: `${"Reminder"}${mark ? `: ${mark}` : ""}, ${day}`, and "New reminder" for the "+". The two words alone are her reminders' own (the area "reminders"), where each stands once.
    expect(REMINDER_WORDS.reminder).toBe("Reminder");
    expect(REMINDER_WORDS.add).toBe("New reminder");
    expect(Object.keys(HOST_CALENDAR_WORDS)).not.toContain("reminder");
    expect(Object.keys(HOST_CALENDAR_WORDS)).not.toContain("newReminder");
    expect(reminderSaid(HOST_CALENDAR_WORDS, "", when.day, "en")).toBe("Reminder, Friday, November 20");
    expect(reminderSaid(HOST_CALENDAR_WORDS, "Sam +1", when.day, "en")).toBe("Reminder: Sam +1, Friday, November 20");
    expect(reminderSaidName("")).toBe("reminderSaid");
    expect(reminderSaidName("Sam")).toBe("reminderNamedSaid");
    // What a call earned: `<strong>{text}</strong>{soFar && " so far"} {firstName}` on the block.
    expect(text(earnedBlockParts(HOST_CALENDAR_WORDS, { text: "$38.04", soFar: false }, "Ben", "en"))).toBe("$38.04 Ben");
    expect(text(earnedBlockParts(HOST_CALENDAR_WORDS, { text: "$38.04", soFar: true }, "Ben", "en"))).toBe("$38.04 so far Ben");
    expect(earnedBlockParts(HOST_CALENDAR_WORDS, { text: "$38.04", soFar: true }, "Ben", "en")).toEqual([{ bold: "$38.04" }, " so far Ben"]);
    // And the row's line while part of the money is still to be charged: `You earned {text}{" so far"}`.
    expect(say(HOST_CALENDAR_WORDS.earnedSoFar, { amount: "$38.04" }, "en")).toBe("You earned $38.04 so far");
  });

  it("what a screen reader is told of a call that earned something is the glued label of before, as one sentence", () => {
    // [`${day}, ${time}`, `${minutes} minutes`, name, "I host", "finished", `earned ${text}${soFar ? " so far" : ""}`].join(", ")
    const values = { ...when, length: { minutes: 30 }, name: "Ben Okafor" };
    expect(earnedCallSaid(HOST_CALENDAR_WORDS, HOME_WORDS, { text: "$38.04", soFar: false }, values, "en")).toBe("Friday, November 20, 2:00 PM, 30 minutes, Ben Okafor, I host, finished, earned $38.04");
    expect(earnedCallSaid(HOST_CALENDAR_WORDS, HOME_WORDS, { text: "$38.04", soFar: true }, values, "en")).toBe("Friday, November 20, 2:00 PM, 30 minutes, Ben Okafor, I host, finished, earned $38.04 so far");
    // A call without a length says the server's own words in its place.
    expect(earnedCallSaid(HOST_CALENDAR_WORDS, HOME_WORDS, { text: "$38.04", soFar: false }, { ...values, length: "Call now" }, "en")).toBe("Friday, November 20, 2:00 PM, Call now, Ben Okafor, I host, finished, earned $38.04");
    expect(earnedSaidName({ text: "$1.00", soFar: false })).toBe("earnedSaid");
    expect(earnedSaidName({ text: "$1.00", soFar: true })).toBe("earnedSaidSoFar");
  });

  it("a translation may put its words in another order, and counts by its own plural forms", () => {
    expect(askBlockSaid(german, 1, "de")).toBe("1 Anfrage");
    expect(askTitleSaid(german, 1, "de")).toBe("Auf meine Antwort wartet 1 Anfrage");
    expect(askTitleSaid(german, 4, "de")).toBe("Auf meine Antwort warten 4 Anfragen");
    expect(askSaid(german, { day: "Freitag, 20. November", time: "14:00", count: 2 }, "de")).toBe("2 Anfragen warten auf meine Antwort: Freitag, 20. November um 14:00");
    expect(say(german.keptBlock, { name: "Ben" }, "de")).toBe("Ben: reserviert");
    expect(keptSaid(german, { day: "Freitag, 20. November", time: "14:00", name: "Ben Okafor" }, "de")).toBe("Für Ben Okafor halte ich eine Zeit frei: Freitag, 20. November um 14:00");
    expect(keptLineSaid(german, 1, "Ben", "de")).toBe("Für Ben freigehalten, 1 Minute: niemand sonst kann diese Zeit buchen.");
    expect(say(german.noteHead, { name: "Sam Lee", day: "Freitag, 20. November" }, "de")).toBe("Freitag, 20. November · Notiz über Sam Lee");
    expect(reminderSaid(german, "Sam", "Freitag, 20. November", "de")).toBe("Freitag, 20. November: Erinnerung an Sam");
    expect(reminderSaid(german, "", "Freitag, 20. November", "de")).toBe("Freitag, 20. November: Erinnerung");
    // The bold amount stands where the translation puts it.
    expect(earnedBlockParts(german, { text: "$38.04", soFar: false }, "Ben", "de")).toEqual(["Ben ", { bold: "$38.04" }]);
    expect(earnedBlockParts(german, { text: "$38.04", soFar: true }, "Ben", "de")).toEqual(["Ben, bisher ", { bold: "$38.04" }]);
  });

  it("a day, a time and a length inside a sentence are written in the sentence's language: English while it waits", () => {
    // Translated: the reader's language. Waiting in English on a German screen: English, so no label is half and half.
    expect(insideHostSaid(german, "askSaid", "de")).toBe("de");
    expect(insideHostSaid(german, "earnedSaid", "de")).toBe("de");
    expect(insideHostSaid(german, "earnedSaidSoFar", "de")).toBe("en");
    expect(insideHostSaid(HOST_CALENDAR_WORDS, "askSaid", "en")).toBe("en");
    // A test build writes a waiting sentence between two marks: it waits all the same.
    const marked = translated(HOST_CALENDAR_WORDS, {}, true);
    expect(marked.keptSaid).toBe(shownWaiting(markedEnglish(HOST_CALENDAR_WORDS.keptSaid)));
    expect(insideHostSaid(marked, "keptSaid", "de")).toBe("en");
    // The length of a call that earned something: the reader's "30 Minuten" in a translated label, "30 minutes" in a waiting one.
    const minuten = { minutes: "{minutes, plural, one {# Minute} other {# Minuten}}" } as unknown as Pick<typeof HOME_WORDS, "minutes">;
    const values = { day: "Freitag, 20. November", time: "14:00", length: { minutes: 30 }, name: "Ben" };
    expect(earnedCallSaid(german, minuten, { text: "$38.04", soFar: false }, values, "de")).toBe("$38.04 verdient, beendet, von mir geleitet: Ben, 30 Minuten, Freitag, 20. November um 14:00");
    expect(earnedCallSaid(german, minuten, { text: "$38.04", soFar: true }, { ...values, ...when }, "de")).toBe("Friday, November 20, 2:00 PM, 30 minutes, Ben, I host, finished, earned $38.04 so far");
  });

  it("the line over the days in another language: whole sentences, the amounts in bold where the translation puts them", () => {
    const line = weekLine(german, { calls: 4, over: false, earned: usd(4000), scheduled: usd(1000) }, week, 124000, false, "de");
    expect(line?.days).toEqual(["Diese Woche: ", { bold: "$10.00" }, " geplant, ", { bold: "$40.00" }, " verdient, 4 Gespräche"]);
    expect(line?.allTime).toEqual([{ bold: "$1,240.00" }, " verdient, insgesamt"]);
    expect(text(weekLine(german, { calls: 1, over: true, earned: usd(0), scheduled: usd(0) }, week, 0, false, "de")?.days)).toBe("Diese Woche: 1 Gespräch geleitet");
    // Three days: the count of the days is a blank of the sentence, said by the language's own forms.
    expect(text(weekLine(german, { calls: 2, over: false, earned: usd(0), scheduled: usd(950) }, { days: 3, holdsToday: true }, 0, false, "de")?.days)).toBe("$9.50 geplant, 2 Gespräche: diese 3 Tage");
    // A host with calls in two moneys (plans/182, part 12): both stand where the one amount stood, wherever the translation puts it.
    expect(text(weekLine(german, { calls: 2, over: false, earned: [], scheduled: [{ currency: "usd", cents: 950 }, { currency: "aud", cents: 6000 }] }, { days: 3, holdsToday: true }, "$80.00 + A$40.00", false, "de")?.days)).toBe("$9.50 + A$60.00 geplant, 2 Gespräche: diese 3 Tage");
    expect(weekLine(german, null, week, "$80.00 + A$40.00", false, "de")?.allTime).toEqual([{ bold: "$80.00 + A$40.00" }, " verdient, insgesamt"]);
    // "from the calls shown" may stand before the line in another language.
    expect(text(weekLine(german, { calls: 1, over: true, earned: usd(0), scheduled: usd(0) }, week, 0, true, "de")?.days)).toBe("Aus den gezeigten Gesprächen: Diese Woche: 1 Gespräch geleitet");
    // The two make ONE sentence: while only one of them is translated, both are said in English.
    const english = text(weekLine(HOST_CALENDAR_WORDS, { calls: 2, over: true, earned: usd(4000), scheduled: usd(0) }, week, 0, true, "en")?.days);
    const onlyAround = translated(HOST_CALENDAR_WORDS, { fromShown: [HOST_CALENDAR_WORDS.fromShown, "Aus den gezeigten Gesprächen: <line></line>"] });
    const onlyLine = translated(HOST_CALENDAR_WORDS, { "week.hostedEarned": [HOST_CALENDAR_WORDS.week.hostedEarned, "Diese Woche: {calls, plural, one {# Gespräch} other {# Gespräche}} geleitet, <b>{earned}</b> verdient"] });
    for (const half of [onlyAround, onlyLine]) expect(text(weekLine(half, { calls: 2, over: true, earned: usd(4000), scheduled: usd(0) }, week, 0, true, "de")?.days)).toBe(english);
    expect(english).toContain("2 calls hosted");
    // A sentence that still waits is the English one, counted the English way.
    expect(text(weekLine(german, { calls: 1, over: false, earned: usd(4000), scheduled: usd(0) }, week, 0, false, "de")?.days)).toBe("This week: 1 call, $40.00 earned");
  });

  it("never says an amount that is nothing, in any sentence of the line", () => {
    // The rule is kept by the choice of the sentence: a sentence that names an amount is taken only when that amount is more than nothing.
    for (const earnedCents of [0, 4000]) for (const scheduledCents of [0, 950]) for (const over of [true, false]) for (const view of [week, { days: 7, holdsToday: false }, { days: 3, holdsToday: false }]) for (const allTime of [0, 124000]) for (const cut of [true, false]) {
      const line = weekLine(german, { calls: 2, over, earned: usd(earnedCents), scheduled: usd(scheduledCents) }, view, allTime, cut, "de");
      const whole = `${text(line?.days)} ${text(line?.allTime)}`;
      expect(whole, whole).not.toContain("$0.00");
      expect(whole.includes("$40.00"), whole).toBe(earnedCents > 0);
      expect(whole.includes("$9.50"), whole).toBe(scheduledCents > 0);
    }
    expect(weekLine(german, null, week, 0, false, "de")).toBeNull();
    // Each of the twelve sentences names exactly the amounts its name says.
    for (const lead of ["week", "days"] as const) {
      for (const [name, sentence] of Object.entries(HOST_CALENDAR_WORDS[lead])) {
        expect(sentence.includes("{earned}"), `${lead}.${name}`).toBe(/earned/i.test(name));
        expect(sentence.includes("{scheduled}"), `${lead}.${name}`).toBe(/scheduled/i.test(name));
        expect(sentence.includes("hosted"), `${lead}.${name}`).toBe(/hosted/i.test(name));
      }
    }
  });

  it("is handed to the website's calendar with the saved cards' word for \"Remove\", and to nothing else of that area", () => {
    const said = hostCalendarSaid(german, CARDS_WORDS);
    expect(said.words).toBe(german);
    expect(said.remove).toBe("Remove");
    expect(Object.keys(said)).toEqual(["words", "remove"]);
  });

  it("the website's and the apps' files read these sentences in the reader's language", () => {
    const page = readFileSync("src/app/page.tsx", "utf8");
    expect(page).toContain('host={hostCalendarSaid(words(language, "host-calendar"), words(language, "cards"))}');
    expect(page).toContain('[DATED_NOTES_WORDS, words(language, "dated-notes")]');
    const web = readFileSync("src/components/calls-calendar.tsx", "utf8");
    for (const used of ["askBlockSaid(hostWords,", "askTitleSaid(hostWords,", "askSaid(hostWords,", "hostWords.answerOnPage", "hostWords.keyAsk", "hostWords.keptBlock", "keptSaid(hostWords,", "hostWords.keptTitle", "keptLineSaid(hostWords,", "hostWords.openHours", "hostWords.keyKept", "hostWords.noteBlock", "hostWords.noteSaid", "hostWords.noteTitle", "hostWords.noteHead", "remindWords.reminder", "remindWords.add", "reminderSaid(hostWords,", "earnedBlockParts(hostWords,", "earnedCallSaid(hostWords,", "weekLine(hostWords,", "host.remove"]) expect(web, used).toContain(used);
    expect(readFileSync("src/components/call-row.tsx", "utf8")).toContain("{call.earned.line}");
    const app = readFileSync("mobile/src/home/calendar.tsx", "utf8");
    for (const used of ['useWords("host-calendar")', 'useWords("cards").remove', "askBlockSaid(host,", "askTitleSaid(host,", "askSaid(host,", "host.keyAsk", "host.keptBlock", "keptSaid(host,", "host.keptTitle", "keptLineSaid(host,", "host.openHours", "host.keyKept", "host.noteBlock", "host.noteSaid", "host.noteHead", 'useWords("reminders")', "remindWords.reminder", "remindWords.add", "reminderSaid(host,", "earnedBlockParts(host,", "earnedCallSaid(host,", "weekLine(host,"]) expect(app, used).toContain(used);
    expect(readFileSync("mobile/src/home/call-row.tsx", "utf8")).toContain("call.earned.line ?? (call.earned.soFar ? say(host.earnedSoFar, { amount: call.earned.text }, language) : call.earned.text)");
    const box = readFileSync("mobile/src/home/calendar-box.tsx", "utf8");
    for (const used of ['useWords("app")', "app.tryAgain", "app.oneMoment"]) expect(box, used).toContain(used);
    // The server writes the row's line whole, from the area that had "You earned {amount}" first.
    const listed = readFileSync("src/lib/home/list-calls.ts", "utf8");
    expect(listed).toContain('words(language, "host-calendar").earnedSoFar : words(language, "host-receipt").earned');
    expect(readFileSync("src/lib/app-door/home.ts", "utf8")).toContain("line: call.earned.line");
    // No sentence of the area is still written into a screen. (Looked for in the code alone: the notes in these files quote the sentences they are about.)
    const code = (file: string) => file.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const [file, written] of [["calls-calendar.tsx", code(web)], ["mobile calendar.tsx", code(app)]] as const) {
      for (const { name, english } of sentencesOf(HOST_CALENDAR_WORDS)) {
        if (/[{<]/.test(english)) continue;
        expect(written.includes(`"${english}"`) || written.includes(`>${english}<`), `${file}: ${name}`).toBe(false);
      }
      for (const piece of ["waiting for my answer`", "a time I am keeping for", "Kept: {", "Note: {", "My note about", "Note about {", " so far", "from the calls shown", "> earned", "> scheduled", "All time:", "kept for {", "I host", "I booked"]) expect(written.includes(piece), `${file}: ${piece}`).toBe(false);
    }
  });

  it("a sentence stands once: what another area already says is read from there", () => {
    const mine = sentencesOf(HOST_CALENDAR_WORDS).map((one) => one.english);
    for (const [area, object] of Object.entries(AREAS)) {
      if (area === "host-calendar") continue;
      const theirs = new Set(sentencesOf(object).map((one) => one.english));
      // "My note" is also the heading over a customer's own note on a request (the area "booking"): another note, so a translation may differ.
      for (const english of mine) if (english !== "My note") expect(theirs.has(english), `${area}: ${english}`).toBe(false);
    }
    expect(CARDS_WORDS.remove).toBe("Remove");
  });
});
