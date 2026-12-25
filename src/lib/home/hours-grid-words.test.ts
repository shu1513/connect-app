import { describe, expect, it } from "vitest";
import {
  blockSaid,
  blockWords,
  busySaid,
  dateLineWords,
  dayHeadSaid,
  everyWords,
  GRID_ENGLISH,
  type GridSaid,
  gridZoneWords,
  HOURS_GRID_WORDS,
  type HoursGridWords,
  listedWords,
  lockedSaid,
  onlyWords,
  overlapWords,
  rangeWords,
  spotSaid,
  tooManyWords,
  waitingRowParts,
} from "./hours-grid-words";
import { applyChange, type SavedHours, startDraft } from "./hours-draft";
import { HOURS_WORDS, hoursLineSaid } from "./hours-words";
import { LIST_WORDS } from "./list-words";
import { NOTIFY_WORDS } from "./notify-words";
import { markedLineSaid, PROPOSE_FORM_WORDS } from "./propose-draft";
import { SIGN_IN_WORDS } from "./sign-in-words";
import { TIME_WORDS } from "./time-words";
import { markedEnglish } from "./translated";
import { WAIT_WORDS } from "./wait-hours";
import { ZONE_WORDS } from "./zone-list";

const block = (startMinute: number, endMinute: number) => ({ startMinute, endMinute });
/** "midnight" as a made-up translation hands it out. */
const MITTERNACHT = { midnight: "Mitternacht" } as unknown as GridSaid["time"];
// Monday, December 21, 2026 is a Monday.
const DAY = "2026-12-21";

describe("the calendar a host paints her hours on, in words (plans/171, part 3, piece 3m)", () => {
  it("English is, word for word, what the calendar wrote by hand until this piece", () => {
    // The glued labels as they stood in src/components/hours-grid.tsx and mobile/src/hosting/hours-grid.tsx.
    expect(everyWords(1)).toBe("Every Monday");
    expect(onlyWords(DAY)).toBe("Only Monday, December 21");
    expect(blockWords(block(540, 720))).toBe("9:00 AM to 12:00 PM");
    expect(blockWords(block(540, 1440))).toBe("9:00 AM to midnight");
    expect(rangeWords(block(540, 725))).toBe("9:00 AM – 12:05 PM");
    expect(rangeWords(block(0, 1440))).toBe("12:00 AM – midnight");
    expect(listedWords({ ...block(540, 720), membersOnly: false })).toBe("9:00 AM to 12:00 PM");
    expect(listedWords({ ...block(540, 720), membersOnly: true })).toBe("9:00 AM to 12:00 PM (members only)");
    // `{weekdayName(block.weekday)}, {blockWords(block)}`: one stretch of her week on a line is the sentence of the page "Available hours" (the area "hours"), which the calendar says from there.
    expect(hoursLineSaid(HOURS_WORDS, TIME_WORDS, { weekday: 1, ...block(540, 1020) }, "en")).toBe("Monday, 9:00 AM to 5:00 PM");
    // The apps' "Propose another time": `${dayShort(day)}, ${clockWords(from)} to ${clockWords(to)}` and the same with `dayLong`. The form's own writer says both (the area "propose-form").
    expect(markedLineSaid(PROPOSE_FORM_WORDS, TIME_WORDS, { day: "2026-12-19", from: 1140, to: 1200 }, "weekdayShort", "en")).toBe("Sat, Dec 19, 7:00 PM to 8:00 PM");
    expect(markedLineSaid(PROPOSE_FORM_WORDS, TIME_WORDS, { day: "2026-12-19", from: 1140, to: 1200 }, "weekdayLong", "en")).toBe("Saturday, December 19, 7:00 PM to 8:00 PM");
    // `{dayLong(day)}: {closedShort.toLowerCase() | spans.join(", ")}`.
    expect(dateLineWords(DAY, [], LIST_WORDS)).toBe("Monday, December 21: closed");
    expect(dateLineWords(DAY, [block(540, 720)], LIST_WORDS)).toBe("Monday, December 21: 9:00 AM to 12:00 PM");
    expect(dateLineWords(DAY, [block(540, 720), block(840, 1020)], LIST_WORDS)).toBe("Monday, December 21: 9:00 AM to 12:00 PM, 2:00 PM to 5:00 PM");
    expect(dateLineWords(DAY, [block(540, 720), block(840, 1020), block(1080, 1140), block(1200, 1440)], LIST_WORDS)).toBe("Monday, December 21: 9:00 AM to 12:00 PM, 2:00 PM to 5:00 PM, 6:00 PM to 7:00 PM, 8:00 PM to midnight");
    // A day's name over the calendar, as a screen reader says it.
    expect(dayHeadSaid(DAY, null)).toBe("Monday, December 21");
    expect(dayHeadSaid(DAY, "closed")).toBe("Monday, December 21, closed on this date");
    expect(dayHeadSaid(DAY, "own")).toBe("Monday, December 21, only this date");
    // One block: `${dayLong}, ${blockWords}, ${own ? "only this date" : everyWords().toLowerCase()}${members ? ", members only" : ""}`.
    expect(blockSaid(DAY, block(540, 600), { own: false, members: false }, 1)).toBe("Monday, December 21, 9:00 AM to 10:00 AM, every monday");
    expect(blockSaid(DAY, block(540, 600), { own: false, members: true }, 1)).toBe("Monday, December 21, 9:00 AM to 10:00 AM, every monday, members only");
    expect(blockSaid(DAY, block(540, 600), { own: true, members: false }, 1)).toBe("Monday, December 21, 9:00 AM to 10:00 AM, only this date");
    expect(blockSaid(DAY, block(540, 600), { own: true, members: true }, 1)).toBe("Monday, December 21, 9:00 AM to 10:00 AM, only this date, members only");
    expect(lockedSaid(DAY, block(540, 720))).toBe("Monday, December 21, 9:00 AM to 12:00 PM (members only)");
    expect(HOURS_GRID_WORDS.onlyMembersMark).toBe([HOURS_GRID_WORDS.onlyMark, HOURS_GRID_WORDS.membersMark].join(" · "));
    // What she is taken for.
    expect(busySaid(block(1080, 1115))).toBe("Busy, 6:00 PM to 6:35 PM");
    expect(busySaid(block(1080, 1115), GRID_ENGLISH, DAY)).toBe("Monday, December 21, Busy, 6:00 PM to 6:35 PM");
    // What a change is refused with.
    expect(overlapWords({ weekday: 1 })).toBe("Those hours overlap hours you already have on Monday.");
    expect(overlapWords({ day: DAY })).toBe("Those hours overlap hours you already have on Monday, December 21.");
    expect(tooManyWords({ weekday: 1 })).toBe("That is a lot of separate hours for Monday. Remove some first.");
    expect(tooManyWords({ day: DAY })).toBe("That is a lot of separate hours for Monday, December 21. Remove some first.");
  });

  it("the line that names her calendar's clock: English shows the zone's key as it always did, another language its plain name", () => {
    expect(gridZoneWords("America/Los_Angeles")).toBe("Times are in your calendar's time zone (America/Los Angeles).");
    expect(gridZoneWords("America/Argentina/Buenos_Aires")).toBe("Times are in your calendar's time zone (America/Argentina/Buenos Aires).");
    const german: GridSaid = { ...GRID_ENGLISH, words: { ...HOURS_GRID_WORDS, zone: "Die Zeiten gelten in der Zeitzone ({zone}) deines Kalenders." } as unknown as HoursGridWords, language: "de" };
    expect(gridZoneWords("America/Los_Angeles", ZONE_WORDS, german)).toBe("Die Zeiten gelten in der Zeitzone (Pacific Time (Los Angeles)) deines Kalenders.");
    // A reader of another language whose sentence still waits in English gets the plain name too, never the key.
    expect(gridZoneWords("America/Los_Angeles", ZONE_WORDS, { ...GRID_ENGLISH, language: "de" })).toBe("Times are in your calendar's time zone (Pacific Time (Los Angeles)).");
  });

  it("what an hour's number of waiting people says aloud: one whole sentence for each thing that stands there", () => {
    expect(spotSaid("2026-12-29", 14, 3, "add")).toBe("Tuesday, December 29, 2 PM to 3 PM. 3 people waiting. Add hours.");
    expect(spotSaid("2026-12-29", 23, 1, "open")).toBe("Tuesday, December 29, 11 PM to 12 AM. 1 person waiting. Open.");
    expect(spotSaid("2026-12-29", 14, 2, "taken")).toBe("Tuesday, December 29, 2 PM to 3 PM. 2 people waiting. Busy.");
    expect(spotSaid("2026-12-29", 14, 2, "off")).toBe("Tuesday, December 29, 2 PM to 3 PM. 2 people waiting. Time off.");
    expect(spotSaid("2026-12-29", 14, 2, null)).toBe("Tuesday, December 29, 2 PM to 3 PM. 2 people waiting.");
    // Each of the five ends with the words that stand alone elsewhere on the calendar.
    expect(HOURS_GRID_WORDS.spotAdd.endsWith(` ${HOURS_WORDS.addHours}.`)).toBe(true);
    expect(HOURS_GRID_WORDS.spotBusy.endsWith(` ${HOURS_GRID_WORDS.busy}.`)).toBe(true);
    expect(HOURS_GRID_WORDS.spotOff.endsWith(` ${HOURS_WORDS.offTitle}.`)).toBe(true);
  });

  it("the row on her home page: the count in bold, and the two English forms other screens still ask for", () => {
    expect(waitingRowParts(HOURS_GRID_WORDS, 4, "en")).toEqual([{ bold: "4 people" }, " are waiting for a time with you"]);
    expect(waitingRowParts(HOURS_GRID_WORDS, 1, "en")).toEqual([{ bold: "1 person" }, " is waiting for a time with you"]);
    expect([WAIT_WORDS.waiting(1), WAIT_WORDS.waiting(4)]).toEqual(["1 person is waiting for a time with you", "4 people are waiting for a time with you"]);
    expect([WAIT_WORDS.waitingPeople(1), WAIT_WORDS.waitingPeople(12)]).toEqual(["1 person", "12 people"]);
    // A language that puts the count last.
    expect(waitingRowParts({ waitingRow: "Auf eine Zeit bei dir {people, plural, one {wartet} other {warten}}: <b>{people, plural, one {# Person} other {# Personen}}</b>" }, 3, "de")).toEqual(["Auf eine Zeit bei dir warten: ", { bold: "3 Personen" }]);
  });

  it("a made-up translation in another order: the day after the hours, and its days and hours in that language", () => {
    const made = {
      ...HOURS_GRID_WORDS,
      every: "{weekday}: jede Woche",
      only: "Nur am {day}",
      span: "von {from} bis {to}",
      range: "{to} ← {from}",
      spanMembers: "(nur Mitglieder) {from}–{to}",
      dateClosed: "geschlossen: {day}",
      dateHours: "{hours} am {day}",
      hoursTwo: "{second} + {first}",
      hoursEnd: "{last} + {first}",
      dayClosedSaid: "an diesem Tag geschlossen: {day}",
      blockUsualSaid: "jeden {weekday}, {from} bis {to} ({day})",
      blockOwnMembersSaid: "nur Mitglieder, nur an diesem Tag: {from} bis {to}, {day}",
      busyDaySaid: "Belegt von {from} bis {to}, {day}",
      overlapWeekday: "Am {weekday} hast du schon Zeiten, die sich damit überschneiden.",
      tooManyDate: "{day}: zu viele einzelne Zeiten. Entferne zuerst welche.",
      spotAdd: "{people, plural, one {# Person wartet} other {# Personen warten}} am {day} von {from} bis {to}. Zeiten hinzufügen.",
    } as unknown as HoursGridWords;
    const german: GridSaid = { words: made, time: MITTERNACHT, language: "de" };
    expect(everyWords(1, german)).toBe("Montag: jede Woche");
    expect(onlyWords(DAY, german)).toBe("Nur am Montag, 21. Dezember");
    expect(blockWords(block(540, 1440), german)).toBe("von 9:00 bis Mitternacht");
    expect(rangeWords(block(540, 725), german)).toBe("12:05 ← 9:00");
    // A block's label has no word in it, so a translation may be the same letters as the English: its hours are the reader's all the same.
    expect(rangeWords(block(540, 725), { ...german, words: { ...made, range: HOURS_GRID_WORDS.range } })).toBe("9:00 – 12:05");
    expect(listedWords({ ...block(540, 720), membersOnly: true }, german)).toBe("(nur Mitglieder) 9:00–12:00");
    expect(hoursLineSaid({ hoursLine: "{from} bis {to}, {day}" as never }, MITTERNACHT, { weekday: 3, ...block(540, 1020) }, "de")).toBe("9:00 bis 17:00, Mittwoch");
    expect(dateLineWords(DAY, [], LIST_WORDS, german)).toBe("geschlossen: Montag, 21. Dezember");
    expect(dateLineWords(DAY, [block(540, 720), block(840, 1020), block(1080, 1140)], { start: "{first}; {rest}", middle: "{first}; {rest}" }, german)).toBe("von 9:00 bis 12:00; von 18:00 bis 19:00 + von 14:00 bis 17:00 am Montag, 21. Dezember");
    expect(dayHeadSaid(DAY, "closed", german)).toBe("an diesem Tag geschlossen: Montag, 21. Dezember");
    // The day's name stays as the language writes it: only English ever said it in small letters.
    expect(blockSaid(DAY, block(540, 600), { own: false, members: false }, 1, german)).toBe("jeden Montag, 9:00 bis 10:00 (Montag, 21. Dezember)");
    expect(blockSaid(DAY, block(540, 600), { own: true, members: true }, 1, german)).toBe("nur Mitglieder, nur an diesem Tag: 9:00 bis 10:00, Montag, 21. Dezember");
    expect(busySaid(block(1080, 1115), german, DAY)).toBe("Belegt von 18:00 bis 18:35, Montag, 21. Dezember");
    expect(overlapWords({ weekday: 1 }, german)).toBe("Am Montag hast du schon Zeiten, die sich damit überschneiden.");
    expect(tooManyWords({ day: DAY }, german)).toBe("Montag, 21. Dezember: zu viele einzelne Zeiten. Entferne zuerst welche.");
    expect(spotSaid("2026-12-29", 14, 3, "add", german)).toBe("3 Personen warten am Dienstag, 29. Dezember von 14 Uhr bis 15 Uhr. Zeiten hinzufügen.");
    expect(spotSaid("2026-12-29", 14, 1, "add", german)).toBe("1 Person wartet am Dienstag, 29. Dezember von 14 Uhr bis 15 Uhr. Zeiten hinzufügen.");
  });

  it("a sentence that still waits in English keeps English days and hours inside it, for a reader of another language", () => {
    // What `words("de", "hours-grid")` hands out before a round of translating: English, marked as English.
    const waiting = Object.fromEntries(Object.entries(HOURS_GRID_WORDS).map(([key, sentence]) => [key, markedEnglish(sentence)])) as unknown as HoursGridWords;
    const german: GridSaid = { words: waiting, time: MITTERNACHT, language: "de" };
    expect(everyWords(1, german)).toContain("Every Monday");
    expect(onlyWords(DAY, german)).toContain("Only Monday, December 21");
    expect(blockWords(block(540, 1440), german)).toContain("9:00 AM to midnight");
    expect(blockSaid(DAY, block(540, 600), { own: false, members: false }, 1, german)).toContain("Monday, December 21, 9:00 AM to 10:00 AM, every monday");
    expect(spotSaid("2026-12-29", 14, 1, "add", german)).toContain("Tuesday, December 29, 2 PM to 3 PM. 1 person waiting. Add hours.");
    expect(overlapWords({ day: DAY }, german)).toContain("already have on Monday, December 21.");
    // A day's name that stands alone is no sentence: it is in the reader's language at once.
    expect(dayHeadSaid(DAY, null, german)).toBe("Montag, 21. Dezember");
  });

  it("a change that is refused is refused in the reader's words", () => {
    const anna: SavedHours = { weekly: [{ id: "00000000-0000-4000-8000-000000000001", weekday: 1, startMinute: 540, endMinute: 720, membersOnly: false }], dates: {} };
    const made = { ...HOURS_GRID_WORDS, noDay: "Wähle mindestens einen Tag.", endAfterStart: "Das Ende muss nach dem Anfang liegen.", overlapWeekday: "Überschneidung am {weekday}.", overlapDate: "Überschneidung am {day}." } as unknown as HoursGridWords;
    const german: GridSaid = { words: made, time: MITTERNACHT, language: "de" };
    const start = startDraft(anna);
    const hours = (startMinute: number, endMinute: number) => ({ startMinute, endMinute, membersOnly: false });
    expect(applyChange(anna, start, { day: DAY, ref: null, block: hours(700, 800), scope: "usual" }, german)).toEqual({ problem: "Überschneidung am Montag." });
    expect(applyChange(anna, start, { day: DAY, ref: null, block: hours(700, 800), scope: "date" }, german)).toEqual({ problem: "Überschneidung am Montag, 21. Dezember." });
    expect(applyChange(anna, start, { day: DAY, ref: null, block: hours(800, 800), scope: "usual" }, german)).toEqual({ problem: "Das Ende muss nach dem Anfang liegen." });
    expect(applyChange(anna, start, { day: "2026-12-22", ref: null, block: hours(600, 660), scope: "usual", weekdays: [] }, german)).toEqual({ problem: "Wähle mindestens einen Tag." });
    // Handed nothing, English as before.
    expect(applyChange(anna, start, { day: DAY, ref: null, block: hours(700, 800), scope: "usual" })).toEqual({ problem: "Those hours overlap hours you already have on Monday." });
  });

  it("a sentence stands once: what other areas already say is not said again here, and the one left for another piece is that piece's", () => {
    const here: string[] = Object.values(HOURS_GRID_WORDS);
    for (const elsewhere of [NOTIFY_WORDS.wholeDay, NOTIFY_WORDS.fewerHours, NOTIFY_WORDS.cancel, SIGN_IN_WORDS.saving, "Remove", "Today", "Close", "The week before", "The week after", "The three days before", "The three days after"]) expect(here, elsewhere).not.toContain(elsewhere);
    // What the page "Available hours" says too is that page's (the area "hours"): the calendar reads it from there.
    for (const elsewhere of [HOURS_WORDS.addHours, HOURS_WORDS.change, HOURS_WORDS.day, HOURS_WORDS.from, HOURS_WORDS.to, HOURS_WORDS.midnight, HOURS_WORDS.membersOnly, HOURS_WORDS.offTitle, HOURS_WORDS.hoursLine]) expect(here, elsewhere).not.toContain(elsewhere);
    expect([HOURS_WORDS.addHours, HOURS_WORDS.change, HOURS_WORDS.day, HOURS_WORDS.from, HOURS_WORDS.to, HOURS_WORDS.midnight, HOURS_WORDS.membersOnly, HOURS_WORDS.offTitle]).toEqual(["Add hours", "Change these hours", "Day", "From", "To", 'To end at midnight, enter 00:00 as the "to" time.', "Members only", "Time off"]);
    expect(new Set(here).size).toBe(here.length);
    // ("Show the whole day" and "Show fewer hours" are read from the area "notify" by every screen now.)
    // "Saving…" is read from the area "sign-in" by the calendar and by the box and the screen "Invite Sam": the old name for it is gone.
    expect(SIGN_IN_WORDS.saving).toBe("Saving…");
    // Counted things have the two forms a language needs, never "=1".
    for (const sentence of here) expect(sentence, sentence).not.toMatch(/=\d/);
  });
});
