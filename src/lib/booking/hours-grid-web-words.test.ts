import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { HOME_CALENDAR_WORDS } from "@/lib/home/home-calendar-words";
import { HOURS_GRID_WORDS, type HoursGridWords } from "@/lib/home/hours-grid-words";
import { HOURS_WORDS } from "@/lib/home/hours-words";
import { LIST_WORDS } from "@/lib/home/list-words";
import { NOTIFY_WORDS } from "@/lib/home/notify-words";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { TIME_WORDS } from "@/lib/home/time-words";
import { ZONE_WORDS } from "@/lib/home/zone-list";
import { sentencesOf } from "@/lib/home/translated";
import { type Area, AREAS } from "@/words/areas";
import { CALENDAR_WORDS } from "./calendar-words";
import { FEWER_HOURS_WORDS } from "./fewer-hours-words";
import { hoursGridEnglish, hoursGridSaidOf } from "./hours-grid-web-words";
import { HOURS_TERMS } from "./hours-terms";

describe("what the website's calendar of hours is handed to say (plans/171, part 3, piece 3m)", () => {
  it("English is what the calendar said before: its own words, and the few it shares with other screens", () => {
    const said = hoursGridEnglish("America/New_York");
    expect(said.language).toBe("en");
    expect(said.words).toBe(HOURS_GRID_WORDS);
    // The labels it shares with the page "Available hours" are that page's (the area "hours").
    expect(said.hours).toBe(HOURS_WORDS);
    expect(said.zone).toBe("Times are in your calendar's time zone (America/New York).");
    expect([said.today, said.weekBefore, said.weekAfter, said.threeBefore, said.threeAfter, said.close, said.cancel, said.remove, said.saving]).toEqual(["Today", "The week before", "The week after", "The three days before", "The three days after", "Close", "Cancel", "Remove", "Saving…"]);
    expect(said.list).toEqual({ start: "{first}, {rest}", middle: "{first}, {rest}" });
    expect(said.time.midnight).toBe("midnight");
    // The two sentences only the website says, to the letter: each stands once, in the area whose step it belongs
    // to ("hours-terms": what the tick does; "fewer-hours": the step for her members, which sends it with the step).
    expect(said.membersHint).toBe('Hours marked "Members only" can be booked by your members with their membership time, and by nobody else. They count toward the room you have for members like any other hours.');
    expect(said.membersHint).toBe(CALENDAR_WORDS.membersHint);
    expect(said.membersHint).toBe(HOURS_TERMS.membersHint);
    expect(FEWER_HOURS_WORDS.smaller).toBe("The smaller time to offer");
  });

  it("a made-up translation: every part is the reader's, and the zone has its plain name inside the reader's sentence", () => {
    const grid = { ...HOURS_GRID_WORDS, zone: "Zeitzone deines Kalenders: {zone}" } as unknown as HoursGridWords;
    const said = hoursGridSaidOf(
      {
        grid,
        hours: { ...HOURS_WORDS, addHours: "Zeiten hinzufügen" } as unknown as typeof HOURS_WORDS,
        terms: { membersHint: "Nur Mitglieder." } as unknown as typeof HOURS_TERMS,
        time: { ...TIME_WORDS, midnight: "Mitternacht" } as unknown as typeof TIME_WORDS,
        zones: ZONE_WORDS,
        calendar: { ...HOME_CALENDAR_WORDS, today: "Heute", close: "Schließen" } as unknown as typeof HOME_CALENDAR_WORDS,
        signIn: { ...SIGN_IN_WORDS, saving: "Speichern…" } as unknown as typeof SIGN_IN_WORDS,
        notify: { cancel: "Abbrechen" } as unknown as typeof NOTIFY_WORDS,
        cards: { remove: "Entfernen" } as unknown as typeof CARDS_WORDS,
        lists: LIST_WORDS,
      },
      "America/Los_Angeles",
      "de",
    );
    expect(said.zone).toBe("Zeitzone deines Kalenders: Pacific Time (Los Angeles)");
    expect([said.language, said.today, said.close, said.cancel, said.remove, said.saving, said.membersHint, said.hours.addHours, said.time.midnight]).toEqual(["de", "Heute", "Schließen", "Abbrechen", "Entfernen", "Speichern…", "Nur Mitglieder.", "Zeiten hinzufügen", "Mitternacht"]);
  });

  it("each sentence of the calendar stands once: none is one that another area already says", () => {
    const mine: Area[] = ["hours-grid"];
    // (An area of refusals may repeat a sentence: refusals are only looked up in such areas, and the apps, which say
    // "The end must be later than the start…" themselves before anything is sent, do not carry them.)
    const elsewhere = new Map<string, string>();
    for (const area of Object.keys(AREAS) as Area[]) if (!mine.includes(area) && !area.endsWith("-refusals")) for (const one of sentencesOf(AREAS[area])) elsewhere.set(one.english, area);
    const twice = mine.flatMap((area) => sentencesOf(AREAS[area]).filter((one) => elsewhere.has(one.english)).map((one) => `${area}.${one.name} = ${elsewhere.get(one.english)}: ${one.english}`));
    // Apart on purpose: two times of day ("9:00 AM to 12:00 PM") and the two dated moments of a time off (the area
    // "hours") read the same in English, and a language may join them with different words.
    expect(twice).toEqual(["hours-grid.span = hours: {from} to {to}"]);
    // No area is left for what only the website says: its two sentences stand in "hours-terms" and "fewer-hours".
    expect(Object.keys(AREAS)).not.toContain("hours-grid-web");
  });

  it("the phone apps do not carry what only the website says about members", () => {
    // The area the apps bundle holds neither sentence, and the apps' list of areas does not name the website's.
    const inApps = JSON.stringify(HOURS_GRID_WORDS);
    expect(inApps).not.toContain("membership time");
    expect(inApps).not.toContain(FEWER_HOURS_WORDS.smaller);
    const apps = readFileSync("mobile/src/lib/words.ts", "utf8");
    expect(apps).toContain('"hours-grid": HOURS_GRID_WORDS');
    // The two areas that hold those sentences are the server's alone: the apps' list names neither.
    for (const name of ['"hours-terms":', "HOURS_TERMS", '"fewer-hours":', "FEWER_HOURS"]) expect(apps).not.toContain(name);
    expect(JSON.stringify(HOURS_WORDS)).not.toContain("membership time");
    // The file the apps read imports nothing outside its folder (mobile/metro.config.js).
    const imports = [...readFileSync("src/lib/home/hours-grid-words.ts", "utf8").matchAll(/from "([^"]+)"/g)].map((match) => match[1]);
    expect(imports.every((from) => from.startsWith("./"))).toBe(true);
  });
});
