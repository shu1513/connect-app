import { describe, expect, it } from "vitest";
import { HOURS_GRID_WORDS } from "./hours-grid-words";
import { chosenSaid, cardLineSaid, KEPT_TIME_WORDS, keptLineSaid, personLineSaid, startLabelSaid, startSaid } from "./kept-time-words";
import { say } from "./say";
import { markedEnglish } from "./translated";
import { ZONE_WORDS } from "./zone-list";

/**
 * "A time for one person" in a person's language (plans/171, part 3, piece 3n): the area's English is what the
 * page and the apps said before, to the letter, and a translation may put its blanks in another order.
 */
describe('the area "kept-time"', () => {
  it("English is what the page said before, to the letter", () => {
    // (The heading is the founder's of 25 December 2026, and no sentence stands under it any more: until then "A time for one person" with a sentence.)
    expect(KEPT_TIME_WORDS.title).toBe("A time set aside for one person");
    expect("words" in KEPT_TIME_WORDS).toBe(false);
    expect(KEPT_TIME_WORDS.noPeople).toBe("There is nobody you can keep a time for right now.");
    expect([KEPT_TIME_WORDS.person, KEPT_TIME_WORDS.choose, KEPT_TIME_WORDS.keep, KEPT_TIME_WORDS.listTitle]).toEqual(["For", "Choose a person", "Keep this time", "Times I am keeping"]);
    // ("Busy" is said once, by the calendar of her hours: the area "hours-grid".)
    expect([HOURS_GRID_WORDS.busy, KEPT_TIME_WORDS.keyShut, KEPT_TIME_WORDS.keyBlock, KEPT_TIME_WORDS.keyAsked]).toEqual(["Busy", "Too soon, or too far ahead", "The time I am choosing", "Asked for, not answered yet"]);
    expect([KEPT_TIME_WORDS.kept, KEPT_TIME_WORDS.removed]).toEqual(["That time is now kept, and the person was told.", "That time is no longer kept."]);
    expect(personLineSaid(KEPT_TIME_WORDS, "Sam Lee", "Nov 20, 2026", "en")).toBe("Sam Lee (last call Nov 20, 2026)");
    expect(cardLineSaid(KEPT_TIME_WORDS, 1, "Dec 2, 2026", "en")).toBe("1 call with you · last call Dec 2, 2026");
    expect(cardLineSaid(KEPT_TIME_WORDS, 2, "Dec 2, 2026", "en")).toBe("2 calls with you · last call Dec 2, 2026");
    expect(keptLineSaid(KEPT_TIME_WORDS, "Thu, Dec 3, 2026, 8:00 PM", "30 minutes", "Sam", "en")).toBe("Thu, Dec 3, 2026, 8:00 PM, 30 minutes, for Sam");
    expect(startSaid(KEPT_TIME_WORDS, "America/Los Angeles", "en")).toBe("Start (America/Los Angeles)");
    expect(say(KEPT_TIME_WORDS.proposeHint, { hours: 24 }, "en")).toBe(
      "Their request for this time ends at once, and they are told. The time you choose is kept for them for up to 24 hours: if they book it, the call is fixed without another step from you.",
    );
  });

  it("the line under the calendar is what was glued before: the day, the time, the length, and what stands in the way", () => {
    const begun = { day: "2026-12-21", minute: 15 * 60 };
    expect(chosenSaid(KEPT_TIME_WORDS, begun, { minutes: 30, said: "30 minutes" }, null, "en")).toBe("Monday, December 21, 3:00 PM, for 30 minutes.");
    expect(chosenSaid(KEPT_TIME_WORDS, begun, { minutes: 30, said: "30 minutes" }, "A time can be kept up to 90 days ahead.", "en")).toBe("Monday, December 21, 3:00 PM, for 30 minutes. A time can be kept up to 90 days ahead.");
    expect(chosenSaid(KEPT_TIME_WORDS, { day: "2026-12-21", minute: 5 }, { minutes: 60, said: "1 hour" }, null, "en")).toBe("Monday, December 21, 12:05 AM, for 1 hour.");
  });

  it("what the phone apps say by themselves is what they glued before", () => {
    expect(KEPT_TIME_WORDS.forNobody).toBe("For: not chosen yet");
    expect(say(KEPT_TIME_WORDS.forPerson, { person: "Sam Lee (last call Nov 20, 2026)" }, "en")).toBe("For: Sam Lee (last call Nov 20, 2026)");
    expect(KEPT_TIME_WORDS.choosePerson).toBe(`Choose (${KEPT_TIME_WORDS.person.toLowerCase()})`);
    expect(say(KEPT_TIME_WORDS.removeOne, { time: "Thu, Dec 3, 2026, 8:00 PM, 30 minutes, for Sam" }, "en")).toBe("Remove (Thu, Dec 3, 2026, 8:00 PM, 30 minutes, for Sam)");
    expect(KEPT_TIME_WORDS.removeSure).toBe("This time will no longer be kept, and the person is told.");
  });

  it("a translation may put the blanks in another order, and then the day and the time are the reader's", () => {
    // A made-up German: the length first, the day last.
    const german = { ...KEPT_TIME_WORDS, chosen: "Für {length}: {clock}, {day}.", chosenStopped: "{why} Für {length}: {clock}, {day}.", line: "Für {name}: {length}, {when}", personLine: "(letzter Anruf {day}) {name}" } as unknown as typeof KEPT_TIME_WORDS;
    const said = chosenSaid(german, { day: "2026-12-21", minute: 15 * 60 }, { minutes: 30, said: "30 Minuten" }, null, "de");
    expect(said).toMatch(/^Für 30 Minuten: 15:00, Montag, 21\. Dezember\.$/);
    expect(chosenSaid(german, { day: "2026-12-21", minute: 15 * 60 }, { minutes: 30, said: "30 Minuten" }, "Zu früh.", "de")).toMatch(/^Zu früh\. Für 30 Minuten: 15:00, Montag/);
    expect(keptLineSaid(german, "Do., 3. Dez. 2026, 20:00", "30 Minuten", "Sam", "de")).toBe("Für Sam: 30 Minuten, Do., 3. Dez. 2026, 20:00");
    expect(personLineSaid(german, "Sam Lee", "20. Nov. 2026", "de")).toBe("(letzter Anruf 20. Nov. 2026) Sam Lee");
  });

  it("a sentence that still waits for its translation keeps its English day and time", () => {
    const waiting = { ...KEPT_TIME_WORDS, chosen: markedEnglish(KEPT_TIME_WORDS.chosen), chosenStopped: markedEnglish(KEPT_TIME_WORDS.chosenStopped) } as unknown as typeof KEPT_TIME_WORDS;
    // The length too: the reader's list says "30 Minuten", the waiting sentence keeps "30 minutes".
    expect(chosenSaid(waiting, { day: "2026-12-21", minute: 15 * 60 }, { minutes: 30, said: "30 Minuten" }, null, "de")).toBe("Monday, December 21, 3:00 PM, for 30 minutes.");
    expect(chosenSaid(waiting, { day: "2026-12-21", minute: 15 * 60 }, { minutes: 90, said: "1 Stunde 30 Minuten" }, "Zu früh.", "de")).toBe("Monday, December 21, 3:00 PM, for 1 hour 30 minutes. Zu früh.");
  });

  it("the time zone in the start label: English shows the key as it always has, another language the zone's name from the list", () => {
    expect(startLabelSaid(KEPT_TIME_WORDS, ZONE_WORDS, "America/Los_Angeles", "en")).toBe("Start (America/Los Angeles)");
    // Read in German while the label still waits: the English it was.
    expect(startLabelSaid(KEPT_TIME_WORDS, ZONE_WORDS, "America/Los_Angeles", "de")).toBe("Start (America/Los Angeles)");
    // Translated: the name from the list, as the reader's zone words have it.
    const zones = { ...ZONE_WORDS };
    expect(startLabelSaid({ start: "Beginn ({zone})" } as unknown as typeof KEPT_TIME_WORDS, zones, "America/Los_Angeles", "de")).toBe("Beginn (Pacific Time (Los Angeles))");
  });

  it("holds sentences only, and none of the words the phone stores do not allow", () => {
    for (const [key, sentence] of Object.entries(KEPT_TIME_WORDS)) expect(typeof sentence, key).toBe("string");
    const all = Object.values(KEPT_TIME_WORDS).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});
