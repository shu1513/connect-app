import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hoursLine as hoursLineByHand } from "@/lib/booking/calendar-words";
import { HOURS_TERMS } from "@/lib/booking/hours-terms";
import { AREAS } from "@/words/areas";
import { HOURS_WORDS, hoursAddedSaid, hoursLineSaid, offLineSaid, ownLineParts, ownLineSaid, zoneLineSaid } from "./hours-words";
import { LIST_WORDS } from "./list-words";
import { say } from "./say";
import { TIME_WORDS } from "./time-words";
import { markedEnglish } from "./translated";
import { ZONE_WORDS } from "./zone-list";

/** A page's or a screen's source as its sentences read: line breaks and indentation gone. */
const read = (path: string) => readFileSync(path, "utf8").replace(/\s+/g, " ");

// Three moments, written by a writer that names them and the language it was handed: "A/en".
const [a, b, c] = [new Date(1), new Date(2), new Date(3)];
const written = (moment: Date, language: string) => `${"ABC"[moment.getTime() - 1]}/${language}`;
const own = (waiting: boolean) => ({ startsAt: a, endsAt: b, freeAgainAt: c, hostName: "Maya", waiting });

describe('"Available hours" in English, word for word (plans/171, part 3, piece 3l)', () => {
  it("the sentences that had a value glued in read as they always did", () => {
    // One stretch of her week, for every weekday and a few times: the hand-written `hoursLine`, which the step for a cut in hours still uses.
    for (let weekday = 1; weekday <= 7; weekday++) {
      for (const [startMinute, endMinute] of [[0, 725], [540, 720], [1110, 1440], [0, 1440]]) {
        expect(hoursLineSaid(HOURS_WORDS, TIME_WORDS, { weekday, startMinute, endMinute }, "en")).toBe(hoursLineByHand({ weekday, startMinute, endMinute }));
      }
    }
    expect(hoursLineSaid(HOURS_WORDS, TIME_WORDS, { weekday: 1, startMinute: 1110, endMinute: 1440 }, "en")).toBe("Monday, 6:30 PM to midnight");
    expect(zoneLineSaid(HOURS_WORDS, ZONE_WORDS, "America/New_York", "en")).toBe("Times are in your calendar's time zone (America/New York). They stay the same for you when the clocks change.");
    expect(hoursAddedSaid(HOURS_WORDS, LIST_WORDS, [1, 3, 5], true, "en")).toBe("Those hours were added on Monday, Wednesday and Friday, for your members only.");
    expect(hoursAddedSaid(HOURS_WORDS, LIST_WORDS, [6, 7], false, "en")).toBe("Those hours were added on Saturday and Sunday.");
    expect([hoursAddedSaid(HOURS_WORDS, LIST_WORDS, [3], false, "en"), hoursAddedSaid(HOURS_WORDS, LIST_WORDS, [], true, "en")]).toEqual(["Those hours were added.", "Those hours were added, for your members only."]);
    expect(ownLineSaid(HOURS_WORDS, own(true), "en", written)).toBe("A/en to B/en: your request to Maya, waiting for an answer. You can be booked again from C/en.");
    expect(ownLineSaid(HOURS_WORDS, own(false), "en", written)).toBe("A/en to B/en: your call with Maya. You can be booked again from C/en.");
    expect(offLineSaid(HOURS_WORDS, { startsAt: a, endsAt: b }, "en", written)).toBe("A/en to B/en");
  });

  it("the website draws the stretch a booking runs as the link, and the rest as words", () => {
    expect(ownLineParts(HOURS_WORDS, own(true), "en", written)).toEqual([{ link: "A/en to B/en" }, ": your request to Maya, waiting for an answer. You can be booked again from C/en."]);
    // A name that holds a mark or a blank stays the letters it is.
    expect(ownLineSaid(HOURS_WORDS, { ...own(false), hostName: "<when>{again}</when>" }, "en", written)).toBe("A/en to B/en: your call with <when>{again}</when>. You can be booked again from C/en.");
  });

  it("what only the apps say, as their screen wrote it", () => {
    const { app } = HOURS_WORDS;
    expect(app.notKnown).toBe("We could not tell whether that was done. Look at what the screen shows now before you try again.");
    expect(say(app.chosen, { label: "Break after each call", value: "5 minutes" }, "en")).toBe("Break after each call: 5 minutes");
    expect([app.change, say(app.changeNamed, { what: "calendar time zone" }, "en"), say(app.removeNamed, { what: "A to B" }, "en"), app.notSaved, app.stay, app.leave]).toEqual(["Change", "Change (calendar time zone)", "Remove (A to B)", "Not saved yet.", "Stay", "Leave"]);
    // The screen says them from the area, and writes none of them itself.
    const screen = read("mobile/src/app/hosting/calendar.tsx");
    for (const said of ["mine.app.notKnown", "mine.chosen", "changeNamed(mine.changeNamed, label, language)", "changeNamed(mine.app.changeNamed, choices.zone.label, language)", "mine.app.removeNamed", "mine.app.notSaved", "mine.app.stay", "mine.app.leave", "<Title>{mine.title}</Title>", "lengthSaid(lengthsSaid, minutes, language)"]) expect(screen, said).toContain(said);
    for (const gone of ["We could not tell whether", ': "Change"}', "Not saved yet.", 'text: "Stay"', 'text: "Leave"', "<Title>Available hours</Title>", "lengthInWords"]) expect(screen, gone).not.toContain(gone);
  });

  it("the three areas are listed, hold sentences only, and what a save means for booked calls stands apart", () => {
    expect(AREAS.hours).toBe(HOURS_WORDS);
    expect(AREAS["hours-terms"]).toBe(HOURS_TERMS);
    expect(Object.keys(HOURS_TERMS).sort()).toEqual(["choicesSaved", "cutSaved", "hoursChanged", "hoursRemoved", "hoursSaved", "membersHint", "offAdded"]);
    // Nothing a phone store forbids, and never the word "free" for a call.
    const all = [...Object.values(HOURS_WORDS).flatMap((one) => (typeof one === "string" ? [one] : Object.values(one))), ...Object.values(HOURS_TERMS)].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat", "free"]) expect(all).not.toContain(word);
  });
});

describe('"Available hours" in another language', () => {
  // A made-up translation, with its blanks in another order.
  const made = {
    ...HOURS_WORDS,
    hoursLine: "von {from} bis {to} am {day}",
    zoneLine: "Die Zeiten gelten in der Zeitzone deines Kalenders ({zone}).",
    hoursAddedOn: "Am {days} kamen diese Zeiten dazu.",
    ownRequest: "Deine Anfrage an {host} wartet (<when>{from} bis {to}</when>). Ab {again} bist du wieder buchbar.",
    offLine: "{from} bis {to}",
  } as unknown as typeof HOURS_WORDS;
  const lists = { two: "{first} und {second}", start: "{first}, {rest}", middle: "{first}, {rest}", end: "{first} und {last}" } as unknown as typeof LIST_WORDS;
  const time = { ...TIME_WORDS, midnight: "Mitternacht" } as unknown as typeof TIME_WORDS;

  it("a day, a time and a list are written in the language of the sentence they stand in", () => {
    expect(hoursLineSaid(made, time, { weekday: 1, startMinute: 1110, endMinute: 1440 }, "de")).toBe("von 18:30 bis Mitternacht am Montag");
    expect(hoursAddedSaid(made, lists, [1, 3, 5], false, "de")).toBe("Am Montag, Mittwoch und Freitag kamen diese Zeiten dazu.");
    expect(ownLineSaid(made, own(true), "de", written)).toBe("Deine Anfrage an Maya wartet (A/de bis B/de). Ab C/de bist du wieder buchbar.");
    expect(ownLineParts(made, own(true), "de", written)).toEqual(["Deine Anfrage an Maya wartet (", { link: "A/de bis B/de" }, "). Ab C/de bist du wieder buchbar."]);
    expect(offLineSaid(made, { startsAt: a, endsAt: b }, "de", written)).toBe("A/de bis B/de");
  });

  it("a reader of another language is shown the zone's plain name, never its key", () => {
    expect(zoneLineSaid(made, ZONE_WORDS, "America/Los_Angeles", "de")).toBe("Die Zeiten gelten in der Zeitzone deines Kalenders (Pacific Time (Los Angeles)).");
    expect(zoneLineSaid(HOURS_WORDS, ZONE_WORDS, "America/Los_Angeles", "en")).toContain("(America/Los Angeles)");
  });

  it("while a sentence waits for its translation, what stands in its blanks is English too", () => {
    // The area as a reader of German gets it before the round of translating: each sentence in English, marked as such.
    const waiting = Object.fromEntries(Object.entries(HOURS_WORDS).map(([name, sentence]) => [name, typeof sentence === "string" ? markedEnglish(sentence) : sentence])) as unknown as typeof HOURS_WORDS;
    expect(hoursLineSaid(waiting, time, { weekday: 1, startMinute: 1110, endMinute: 1440 }, "de")).toBe("Monday, 6:30 PM to midnight");
    expect(hoursAddedSaid(waiting, lists, [1, 3, 5], false, "de")).toBe("Those hours were added on Monday, Wednesday and Friday.");
    expect(ownLineSaid(waiting, own(false), "de", written)).toBe("A/en to B/en: your call with Maya. You can be booked again from C/en.");
    expect(offLineSaid(waiting, { startsAt: a, endsAt: b }, "de", written)).toBe("A/en to B/en");
  });
});
