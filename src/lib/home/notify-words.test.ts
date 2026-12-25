import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WAIT_REFUSALS } from "@/lib/waits/refusal-words";
import { NOTIFY_WORDS, notifyHourSaid, notifyTitleSaid, notifyZoneSaid } from "./notify-words";
import { say } from "./say";
import { translated } from "./translated";
import { WAIT_HOURS, WAIT_WORDS } from "./wait-hours";

// Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
const GERMAN = translated(NOTIFY_WORDS, {
  title: [NOTIFY_WORDS.title, "Wenn {name} zu diesen Zeiten frei wird, sag mir Bescheid"],
  zone: [NOTIFY_WORDS.zone, "{zone} ist die Zeitzone"],
  stopFor: [NOTIFY_WORDS.stopFor, "{name}: beenden"],
  hour: [NOTIFY_WORDS.hour, "{hour} am {day}"],
});

describe('"Notify me when a time opens", as the website and the apps say it (plans/171, piece 2f)', () => {
  it("the small week reads in English as it always did", () => {
    expect(notifyTitleSaid(NOTIFY_WORDS, "Maya", "en")).toBe("Notify me when Maya is available at these times");
    expect(notifyZoneSaid(NOTIFY_WORDS, "Pacific Time (Los Angeles)", "en")).toBe("Time zone: Pacific Time (Los Angeles)");
    expect(notifyHourSaid(NOTIFY_WORDS, "Monday", "2 PM", "en")).toBe("Monday 2 PM");
    expect(say(NOTIFY_WORDS.stopFor, { name: "Maya" }, "en")).toBe("Stop: Maya");
    expect(NOTIFY_WORDS).toMatchObject({
      save: "Notify me",
      saved: "You'll be notified when a time opens.",
      change: "Change",
      stop: "Stop",
      cancel: "Cancel",
      wholeDay: "Show the whole day",
      fewerHours: "Show fewer hours",
      listTitle: "Waiting for a time",
      nowSaved: "Saved.",
      nowStopped: "Stopped.",
      wentWrong: "Something went wrong. Nothing was changed. Please try again.",
    });
  });

  it("another language puts the name, the zone, the day and the hour where they belong", () => {
    expect(notifyTitleSaid(GERMAN, "Maya", "de")).toBe("Wenn Maya zu diesen Zeiten frei wird, sag mir Bescheid");
    expect(notifyZoneSaid(GERMAN, "Mitteleuropäische Zeit (Berlin)", "de")).toBe("Mitteleuropäische Zeit (Berlin) ist die Zeitzone");
    expect(notifyHourSaid(GERMAN, "Montag", "14 Uhr", "de")).toBe("14 Uhr am Montag");
    expect(say(GERMAN.stopFor, { name: "Maya" }, "de")).toBe("Maya: beenden");
    // A sentence that waits for its translation is English.
    expect(GERMAN.save).toBe("Notify me");
  });

  it("what the server refuses with reads in English as it always did", () => {
    expect(WAIT_REFUSALS.noMarks).toBe("Mark at least one hour.");
    expect(WAIT_REFUSALS.notNow).toBe("That cannot be saved right now.");
    expect(say(WAIT_REFUSALS.tooMany, { limit: WAIT_HOURS.perPerson }, "en")).toBe("You are waiting for 20 hosts already. Stop one first.");
    expect(say(WAIT_REFUSALS.tooMany, { limit: 1 }, "en")).toBe("You are waiting for 1 host already. Stop one first.");
  });

  it("every entry is a sentence, none explains a rule at length, and none says a call is free", () => {
    for (const [name, words] of [...Object.entries(NOTIFY_WORDS), ...Object.entries(WAIT_REFUSALS)]) {
      expect(typeof words, name).toBe("string");
      expect(words.toLowerCase(), name).not.toMatch(/\bfree\b/);
      expect(words.length, name).toBeLessThan(110);
    }
  });

  it("what is left beside it is the home page's row and the host's own row, not a customer's small week", () => {
    expect(Object.keys(WAIT_WORDS).sort()).toEqual(["availableNow", "hideAvailableNow", "waiting", "waitingPeople"]);
  });

  it("the website's and the apps' files read these sentences in the reader's language", () => {
    const box = readFileSync("src/components/wait-box.tsx", "utf8");
    for (const used of ["words.saved", "words.change", "words.stop", "words.save", "words.cancel", "notifyTitleSaid(words,", "notifyZoneSaid(words,", "weekStartFor(language,"]) expect(box, used).toContain(used);
    const week = readFileSync("src/components/wait-week.tsx", "utf8");
    for (const used of ["said.fewerHours", "said.wholeDay", "notifyHourSaid(said,"]) expect(week, used).toContain(used);
    expect(readFileSync("src/app/h/[handle]/page.tsx", "utf8")).toContain('said={{ notify: words(language, "notify"), zones: calendar.zones }}');
    const actions = readFileSync("src/app/h/[handle]/wait-actions.ts", "utf8");
    for (const used of ['words(language, "notify").nowSaved', 'words(language, "notify-refusals").noMarks', 'words(language, "notify-refusals").notNow', "refusalSaid(error, language)", "said.nowStopped", "said.wentWrong"]) expect(actions, used).toContain(used);
    const following = readFileSync("src/app/following/page.tsx", "utf8");
    for (const used of ['const notify = words(language, "notify");', "notify.listTitle", "notify.stop"]) expect(following, used).toContain(used);
    // The apps: their own screen parts, and the door that answers them in the asker's language.
    const appBox = readFileSync("mobile/src/hosts/wait-box.tsx", "utf8");
    for (const used of ['useWords("notify")', "said.saved", "said.change", "said.stop", "said.save", "said.cancel", "notifyTitleSaid(said,", "notifyZoneSaid(said,", "calendarWeekStart(language,"]) expect(appBox, used).toContain(used);
    const appWeek = readFileSync("mobile/src/hosts/wait-week.tsx", "utf8");
    for (const used of ["said.fewerHours", "said.wholeDay", "notifyHourSaid(said,"]) expect(appWeek, used).toContain(used);
    const save = readFileSync("src/app/api/app/hosts/[handle]/wait/route.ts", "utf8");
    for (const used of ['words(asked.language, "notify")', 'words(asked.language, "notify-refusals")', "refusals.noMarks", "refusals.notNow", "said.nowSaved", 'refuseWith("not_valid", error, asked.language)']) expect(save, used).toContain(used);
    const stop = readFileSync("src/app/api/app/hosts/[handle]/wait/stop/route.ts", "utf8");
    for (const used of ['words(asked.language, "notify")', "said.nowStopped", "said.wentWrong"]) expect(stop, used).toContain(used);
    // No English of the small week is written into a screen any more. (Their comments still name the link, "Notify me when a time opens".)
    for (const file of [box, week, appBox, appWeek]) for (const english of ["Time zone:", "Show the whole day", "Show fewer hours", "You'll be notified"]) expect(file, english).not.toContain(english);
  });
});
