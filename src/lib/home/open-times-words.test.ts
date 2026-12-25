import { describe, expect, it } from "vitest";
import { OPEN_TIMES_ENGLISH, OPEN_TIMES_WORDS, chosenSaid, daySaid, goOnSaid, timeSaid, zoneLineNamed, zoneLineSaid, zonesInside } from "./open-times-words";
import { partsOf, say } from "./say";
import { translated } from "./translated";
import { ZONE_WORDS } from "./zone-list";

// Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
const GERMAN = translated(OPEN_TIMES_WORDS, {
  zone: [OPEN_TIMES_WORDS.zone, "Zeitzone: {zone}"],
  zoneMarked: [OPEN_TIMES_WORDS.zoneMarked, "★ {mark}. Zeitzone: {zone}"],
  dayNone: [OPEN_TIMES_WORDS.dayNone, "Keine freien Zeiten am {day}"],
  dayOpenToday: [OPEN_TIMES_WORDS.dayOpenToday, "Heute, {day}: {count, plural, one {# freie Zeit} other {# freie Zeiten}}"],
  timeMarked: [OPEN_TIMES_WORDS.timeMarked, "{mark}: {time} am {day}"],
  chosenButton: [OPEN_TIMES_WORDS.chosenButton, "Unter den Zeiten steht „{button}“. Gewählt: {time}."],
  goOn: [OPEN_TIMES_WORDS.goOn, "{day}, {time}: {button}"],
  noneInMonth: [OPEN_TIMES_WORDS.noneInMonth, "Im {month} gibt es keine freien Zeiten."],
});

describe("what the month calendar of a host's open times says (plans/171, piece 2e)", () => {
  it("the line that names the time zone reads in English as it always did", () => {
    expect(zoneLineSaid(OPEN_TIMES_WORDS, "Pacific Time (Los Angeles)", null, "en")).toBe("Time zone: Pacific Time (Los Angeles)");
    expect(zoneLineSaid(OPEN_TIMES_WORDS, "Pacific Time (Los Angeles)", "A time for members only", "en")).toBe("Time zone: Pacific Time (Los Angeles). ★ A time for members only");
    // The zone's name is written as the line's language writes it: English zone words while the line still waits.
    const germanZones = translated(ZONE_WORDS, Object.fromEntries(Object.entries(ZONE_WORDS).filter(([, said]) => typeof said === "string").slice(0, 400).map(([key, said]) => [key, [said as string, `${said as string} (de)`]])) as never);
    const lineWaits = translated(OPEN_TIMES_WORDS, {});
    const lineSaid = translated(OPEN_TIMES_WORDS, { zone: [OPEN_TIMES_WORDS.zone, "Zeitzone: {zone}"] });
    const english = zoneLineNamed(OPEN_TIMES_WORDS, ZONE_WORDS, "America/Los_Angeles", null, null, "en");
    expect(english).toBe("Time zone: Pacific Time (Los Angeles)");
    expect(zoneLineNamed(lineWaits, germanZones, "America/Los_Angeles", null, null, "de")).toBe(english);
    expect(zonesInside(lineWaits, "zone", germanZones, "de")).toBe(ZONE_WORDS);
    expect(zonesInside(lineSaid, "zone", germanZones, "de")).toBe(germanZones);
    expect(zonesInside(lineSaid, "zoneMarked", germanZones, "de")).toBe(ZONE_WORDS);
    expect(say(OPEN_TIMES_WORDS.zoneChange, { zone: "Pacific Time (Los Angeles)" }, "en")).toBe("Time zone: Pacific Time (Los Angeles). Change");
    expect(say(OPEN_TIMES_WORDS.zoneClose, { zone: "Pacific Time (Los Angeles)" }, "en")).toBe("Time zone: Pacific Time (Los Angeles). Close the list");
  });

  it("where the zone is a list to choose from, the words before it and after it are the ones the page wrote", () => {
    expect(partsOf(OPEN_TIMES_WORDS.zoneChoice)).toEqual(["Time zone: ", { mark: "zone", text: "" }]);
    const marked = partsOf(OPEN_TIMES_WORDS.zoneChoiceMarked);
    expect(marked[0]).toBe("Time zone: ");
    expect(marked[1]).toEqual({ mark: "zone", text: "" });
    expect(say(marked[2] as string, { mark: "A time for members only" }, "en")).toBe(". ★ A time for members only");
    // The page fills every part alike: a part with no blank stays as it is.
    expect(say(marked[0] as string, { mark: "A time for members only" }, "en")).toBe("Time zone: ");
  });

  it("a day is said to a screen reader in English as it always was", () => {
    expect(daySaid(OPEN_TIMES_WORDS, "Tuesday, December 1", 0, false, "en")).toBe("Tuesday, December 1, no open times");
    expect(daySaid(OPEN_TIMES_WORDS, "Tuesday, December 1", 0, true, "en")).toBe("Tuesday, December 1, no open times, today");
    expect(daySaid(OPEN_TIMES_WORDS, "Tuesday, December 1", 1, false, "en")).toBe("Tuesday, December 1, 1 open time");
    expect(daySaid(OPEN_TIMES_WORDS, "Tuesday, December 1", 9, false, "en")).toBe("Tuesday, December 1, 9 open times");
    expect(daySaid(OPEN_TIMES_WORDS, "Tuesday, December 1", 9, true, "en")).toBe("Tuesday, December 1, 9 open times, today");
  });

  it("a time, what was chosen, and the button that goes on are said in English as they always were", () => {
    expect(timeSaid(OPEN_TIMES_WORDS, "Tuesday, December 1", "6:00 PM", null, "en")).toBe("Tuesday, December 1, 6:00 PM");
    expect(timeSaid(OPEN_TIMES_WORDS, "Tuesday, December 1", "6:00 PM", "A time for members only", "en")).toBe("Tuesday, December 1, 6:00 PM, A time for members only");
    expect(chosenSaid(OPEN_TIMES_WORDS, "6:00 PM", null, "en")).toBe("6:00 PM chosen. The request is under the times.");
    expect(chosenSaid(OPEN_TIMES_WORDS, "6:00 PM", "Reserve", "en")).toBe("6:00 PM chosen. Reserve is under the times.");
    expect(goOnSaid(OPEN_TIMES_WORDS, "Reserve", "Tuesday, December 1", "6:00 PM", null, "en")).toBe("Reserve: Tuesday, December 1, 6:00 PM");
    expect(goOnSaid(OPEN_TIMES_WORDS, "Reserve with your membership", "Tuesday, December 1", "6:00 PM", "A time for members only", "en")).toBe("Reserve with your membership: Tuesday, December 1, 6:00 PM, A time for members only");
    expect(say(OPEN_TIMES_WORDS.noneInMonth, { month: "January" }, "en")).toBe("No open times in January.");
  });

  it("another language orders each of them its own way, and counts its own way", () => {
    expect(zoneLineSaid(GERMAN, "Pazifische Zeit (Los Angeles)", null, "de")).toBe("Zeitzone: Pazifische Zeit (Los Angeles)");
    expect(zoneLineSaid(GERMAN, "Pazifische Zeit (Los Angeles)", "Nur für Mitglieder", "de")).toBe("★ Nur für Mitglieder. Zeitzone: Pazifische Zeit (Los Angeles)");
    expect(daySaid(GERMAN, "Dienstag, 1. Dezember", 0, false, "de")).toBe("Keine freien Zeiten am Dienstag, 1. Dezember");
    expect(daySaid(GERMAN, "Dienstag, 1. Dezember", 1, true, "de")).toBe("Heute, Dienstag, 1. Dezember: 1 freie Zeit");
    expect(daySaid(GERMAN, "Dienstag, 1. Dezember", 9, true, "de")).toBe("Heute, Dienstag, 1. Dezember: 9 freie Zeiten");
    expect(timeSaid(GERMAN, "Dienstag, 1. Dezember", "18:00", "Nur für Mitglieder", "de")).toBe("Nur für Mitglieder: 18:00 am Dienstag, 1. Dezember");
    expect(chosenSaid(GERMAN, "18:00", "Reservieren", "de")).toBe("Unter den Zeiten steht „Reservieren“. Gewählt: 18:00.");
    expect(goOnSaid(GERMAN, "Reservieren", "Dienstag, 1. Dezember", "18:00", null, "de")).toBe("Dienstag, 1. Dezember, 18:00: Reservieren");
    expect(say(GERMAN.noneInMonth, { month: "Januar" }, "de")).toBe("Im Januar gibt es keine freien Zeiten.");
    // A sentence with no translation yet is said in English.
    expect(daySaid(GERMAN, "Dienstag, 1. Dezember", 2, false, "de")).toBe("Dienstag, 1. Dezember, 2 open times");
  });

  it("the plain words are the ones the calendar showed before", () => {
    expect(OPEN_TIMES_WORDS).toMatchObject({ loading: "Loading the open times…", previousMonth: "Previous month", nextMonth: "Next month", oneMoment: "One moment…", parts: { Morning: "Morning", Afternoon: "Afternoon", Evening: "Evening" } });
  });

  it("a screen that has not been moved yet is handed the calendar in English", () => {
    expect(OPEN_TIMES_ENGLISH).toEqual({ language: "en", times: OPEN_TIMES_WORDS, zones: ZONE_WORDS });
  });
});
