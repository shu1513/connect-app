import { describe, expect, it } from "vitest";
import { CHECK_IN_WORDS } from "./check-in";
import { HOURS_GRID_WORDS } from "./hours-grid-words";
import { LIST_WORDS } from "./list-words";
import { bellSaid, doneNamedSaid, dueParts, dueSaid, namesParts, REMINDER_ENGLISH, REMINDER_WORDS, reminderSetSaid, takeOffSaid, type ReminderSaid } from "./reminder-words";
import { markedEnglish } from "./translated";

/**
 * A host's reminders in her language (plans/171, part 3, piece 3r): the area's English is what the page and the
 * apps said before, to the letter, and a translation may put the names where its language has them.
 */
describe('the area "reminders"', () => {
  it("English is what the screens said before, to the letter", () => {
    expect(bellSaid(REMINDER_ENGLISH, "Sam Rivera")).toBe("Remind me to check in with Sam Rivera");
    expect([REMINDER_WORDS.week, REMINDER_WORDS.month, REMINDER_WORDS.remove, REMINDER_ENGLISH.done]).toEqual(["Next week", "Next month", "Remove", "Done"]);
    expect(reminderSetSaid(REMINDER_ENGLISH, "2026-12-28")).toBe("Reminder: Dec 28");
    expect(dueSaid(REMINDER_ENGLISH, ["Sam Rivera"])).toBe("Check in with Sam Rivera");
    expect(dueSaid(REMINDER_ENGLISH, ["Sam", "Priya"])).toBe("Check in with Sam and Priya");
    expect(dueSaid(REMINDER_ENGLISH, ["Sam", "Priya", "Leo"])).toBe("Check in with Sam, Priya and Leo");
    expect(doneNamedSaid(REMINDER_ENGLISH, "Check in with Sam")).toBe("Done: Check in with Sam");
    expect([REMINDER_WORDS.reminder, REMINDER_WORDS.add, REMINDER_WORDS.day, REMINDER_WORDS.text, REMINDER_WORDS.addPerson, REMINDER_WORDS.name, REMINDER_WORDS.nobodyToAdd, REMINDER_WORDS.save]).toEqual(["Reminder", "New reminder", "Day", "What to remember", "Add a person", "Name", "Nobody to add.", "Save"]);
    expect(takeOffSaid(REMINDER_ENGLISH, "Sam")).toBe("Take Sam off");
    expect([REMINDER_WORDS.needsSomething, REMINDER_WORDS.notThisDay, REMINDER_ENGLISH.wentWrong]).toEqual(["Write something or add a person.", "Pick today or a later day.", "Something went wrong. Please try again."]);
  });

  it("the old names say the area's English", () => {
    expect(CHECK_IN_WORDS.bell("Sam")).toBe(bellSaid(REMINDER_ENGLISH, "Sam"));
    expect(CHECK_IN_WORDS.set("2026-12-28")).toBe("Reminder: Dec 28");
    expect(CHECK_IN_WORDS.due("Sam")).toBe("Check in with Sam");
    expect(CHECK_IN_WORDS.takeOff("Sam")).toBe("Take Sam off");
    expect([CHECK_IN_WORDS.reminder, CHECK_IN_WORDS.add, CHECK_IN_WORDS.done, CHECK_IN_WORDS.wentWrong]).toEqual([REMINDER_WORDS.reminder, REMINDER_WORDS.add, "Done", "Something went wrong. Please try again."]);
  });

  it("drawn name by name, the row is what the screens glued before", () => {
    // The page wrote "Check in with " and then each name with ", " or " and " before it.
    expect(dueParts(REMINDER_ENGLISH, 1)).toEqual(["Check in with ", 0]);
    expect(dueParts(REMINDER_ENGLISH, 2)).toEqual(["Check in with ", 0, " and ", 1]);
    expect(dueParts(REMINDER_ENGLISH, 3)).toEqual(["Check in with ", 0, ", ", 1, " and ", 2]);
    // Under words of her own the names stood with commas only.
    expect(namesParts(REMINDER_ENGLISH, 1)).toEqual([0]);
    expect(namesParts(REMINDER_ENGLISH, 2)).toEqual([0, ", ", 1]);
    expect(namesParts(REMINDER_ENGLISH, 4)).toEqual([0, ", ", 1, ", ", 2, ", ", 3]);
    expect(namesParts(REMINDER_ENGLISH, 0)).toEqual([]);
  });

  it("a translation may put the names first, joins them its own way, and writes the day its own way", () => {
    // A made-up German: the names before the verb, "und" between the last two, the day before the word.
    const german: ReminderSaid = {
      words: { ...REMINDER_WORDS, due: "Bei {names} melden", set: "{day}: Erinnerung", bell: "An {name} erinnern", doneNamed: "{what} – erledigt" } as unknown as typeof REMINDER_WORDS,
      wentWrong: "Etwas ist schiefgegangen.",
      done: "Erledigt",
      lists: { two: "{first} und {second}", start: "{first}, {rest}", middle: "{first}, {rest}", end: "{first} und {last}" },
      commas: { two: "{first}; {second}", start: "{first}; {rest}", middle: "{first}; {rest}", end: "{first}; {last}" },
      language: "de",
    };
    expect(dueSaid(german, ["Sam", "Priya", "Leo"])).toBe("Bei Sam, Priya und Leo melden");
    expect(dueParts(german, 3)).toEqual(["Bei ", 0, ", ", 1, " und ", 2, " melden"]);
    expect(namesParts(german, 3)).toEqual([0, "; ", 1, "; ", 2]);
    expect(reminderSetSaid(german, "2026-12-28")).toMatch(/^28\. Dez\.?: Erinnerung$/);
    expect(bellSaid(german, "Sam")).toBe("An Sam erinnern");
    expect(doneNamedSaid(german, "Bei Sam melden")).toBe("Bei Sam melden – erledigt");
    // The people of a reminder with no words: written by the same language as the sentence around them.
    expect(doneNamedSaid(german, { names: ["Sam", "Priya"] })).toBe("Bei Sam und Priya melden – erledigt");
    const outerWaits: ReminderSaid = { ...german, words: { ...german.words, doneNamed: markedEnglish(REMINDER_WORDS.doneNamed) } as unknown as typeof REMINDER_WORDS };
    const innerWaits: ReminderSaid = { ...german, words: { ...german.words, due: markedEnglish(REMINDER_WORDS.due) } as unknown as typeof REMINDER_WORDS };
    for (const half of [outerWaits, innerWaits]) expect(doneNamedSaid(half, { names: ["Sam", "Priya"] })).toBe("Done: Check in with Sam and Priya");
    // Her own words are hers: never rewritten.
    expect(doneNamedSaid(outerWaits, "Bei Sam melden")).toBe("Done: Bei Sam melden");
  });

  it("a sentence that still waits for its translation keeps its English day and its English join", () => {
    const waiting: ReminderSaid = {
      ...REMINDER_ENGLISH,
      words: { ...REMINDER_WORDS, due: markedEnglish(REMINDER_WORDS.due), set: markedEnglish(REMINDER_WORDS.set) } as unknown as typeof REMINDER_WORDS,
      lists: { two: "{first} und {second}", start: "{first}, {rest}", middle: "{first}, {rest}", end: "{first} und {last}" },
      language: "de",
    };
    expect(dueSaid(waiting, ["Sam", "Priya"])).toBe("Check in with Sam and Priya");
    expect(dueParts(waiting, 2)).toEqual(["Check in with ", 0, " and ", 1]);
    expect(reminderSetSaid(waiting, "2026-12-28")).toBe("Reminder: Dec 28");
  });

  it("a name is put in as the letters it is", () => {
    expect(dueSaid(REMINDER_ENGLISH, ["{names}", "Sam, and Co"])).toBe("Check in with {names} and Sam, and Co");
    expect(takeOffSaid(REMINDER_ENGLISH, "{name}")).toBe("Take {name} off");
  });

  it("holds sentences only, and none of the words the phone stores do not allow", () => {
    for (const [key, sentence] of Object.entries(REMINDER_WORDS)) expect(typeof sentence, key).toBe("string");
    const all = Object.values(REMINDER_WORDS).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat", "membership"]) expect(all).not.toContain(word);
    // The join of several names is the list helper's own, and "Done" the hours calendar's: never a second copy here.
    expect(REMINDER_ENGLISH.lists).toBe(LIST_WORDS);
    expect(REMINDER_ENGLISH.done).toBe(HOURS_GRID_WORDS.done);
    expect(Object.values(REMINDER_WORDS)).not.toContain("Done");
  });
});
