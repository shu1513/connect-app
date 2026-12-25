import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { gridZoneWords, HOURS_GRID_WORDS } from "@/lib/home/hours-grid-words";
import { NOTIFY_WORDS } from "@/lib/home/notify-words";
import { HOURS_GRID_WEB_WORDS } from "./hours-grid-web-words";
import { breakChoice, CALENDAR_WORDS, clockText, CUT_WORDS, cutChange, cutSetChange, cutInvitations, cutLeaving, cutMember, cutNeeded, cutOpenOffer, cutOwed, dayOverlap, dayTooMany, dayWords, horizonChoice, hoursAddedOn, hoursLine, hoursOverlap, hoursTooMany, noticeChoice, ownLine, zoneWords } from "./calendar-words";

/** A page's source as its sentences read: line breaks and indentation gone, the two written-out signs put back. */
const read = (path: string) => readFileSync(path, "utf8").replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/\\"/g, '"').replace(/\s+/g, " ");

describe("a host's calendar, as the website and the app both say it", () => {
  // The page, and the words of the calendar she paints her hours on, which the page's calendar says from that file (plans/94).
  // (Those words are the areas "hours-grid" and "hours-grid-web" since plans/171, part 3, piece 3m.)
  const page = `${read("src/app/host/calendar/page.tsx")} ${read("src/lib/home/hours-draft.ts")} ${read("src/lib/home/hours-grid-words.ts")} ${read("src/lib/booking/hours-grid-web-words.ts")}`;
  const grid = read("src/components/hours-grid.tsx");

  it("every sentence of the calendar page that the app says too is in the page's source, to the letter", () => {
    const { choicesSaved, lengthsWrong, lengthsNone, lengthsTooMany, lengthsEndsWrong, lengthsLabel, lengthsMinutes, lengthsPrice, addLength, removeLength, shortest, longest, hoursAdded, hoursAddedMembers, hoursRemoved, hoursChanged, hoursGone, membersNotYetAdd, membersNotYetKeep, offAdded, offRemoved, cutSaved, wentWrong, paused, wentWrongApp, touchesMembers, needsAll, changedMeanwhile, dayPast, dayTooFar, hoursSaved, hoursTitle, ...onThePage } = CALENDAR_WORDS;
    for (const [key, sentence] of Object.entries(onThePage)) expect(page, key).toContain(sentence);
    // No grey sentence under a heading of this page any more (the founder, 18 December 2026): the headings say it.
    for (const gone of ["Changing this moves", "How close to its start", "With a short break", "whatever your hours say", "Nobody can book you at these times"]) expect(page).not.toContain(gone);
    expect(onThePage.noticeLabel).toBe("How soon before a call it can be booked");
    // Her call lengths are a part of their own, which says its words from the shared ones (plans/146-three-typed-call-lengths.md);
    // the two labels of the old lists are only an installed app's now, and the note under them is empty.
    const field = read("src/components/call-lengths-field.tsx");
    expect(page).toContain("<CallLengthsField ");
    for (const word of ["lengthsLabel", "lengthsMinutes", "lengthsPrice", "addLength", "removeLength"]) expect(field, word).toContain(`CALENDAR_WORDS.${word}`);
    expect([lengthsLabel, lengthsMinutes, lengthsPrice, addLength, removeLength]).toEqual(["Call lengths", "Minutes", "Price", "Add length", "Remove this length"]);
    expect([shortest, longest]).toEqual(["Shortest call", "Longest call"]);
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).toMatch(/longestLabel: CALENDAR_WORDS\.longest,\n\s+hint: "",/);
    expect([lengthsNone, lengthsWrong, lengthsTooMany]).toEqual(["Offer at least one call length.", "A call length is from 5 to 360 minutes.", "Offer up to 3 call lengths."]);
    expect(lengthsEndsWrong).toBe("Choose your shortest and your longest call from the lists. The shortest cannot be longer than the longest.");
    // The forms' answers are read from the file by the website's own actions.
    const actions = readFileSync("src/app/host/calendar/actions.ts", "utf8");
    // (Her hours are saved as one set, with one sentence; the sentences for one stretch added, changed or removed are still the phone app's.)
    for (const key of ["choicesSaved", "hoursSaved", "offAdded", "offRemoved", "cutSaved", "wentWrong"]) expect(actions, key).toContain(`CALENDAR_WORDS.${key}`);
    const door = readFileSync("src/lib/app-door/calendar.ts", "utf8");
    for (const key of ["hoursTitle", "hoursRemoved", "hoursChanged", "hoursGone", "membersNotYetAdd", "membersNotYetKeep"]) expect(door, key).toContain(`CALENDAR_WORDS.${key}`);
    expect(door).toContain("hoursAddedOn(");
    expect([choicesSaved, lengthsWrong, hoursAdded, hoursAddedMembers, hoursRemoved, hoursChanged, hoursGone, membersNotYetAdd, membersNotYetKeep, offAdded, offRemoved, cutSaved, wentWrong, paused, wentWrongApp, touchesMembers, needsAll, changedMeanwhile, dayPast, dayTooFar, hoursSaved, hoursTitle].every((one) => one.length > 10)).toBe(true);
    // The calendar she paints on says the same words as the app's list where both say a thing.
    expect([HOURS_GRID_WORDS.membersOnly, HOURS_GRID_WEB_WORDS.membersHint, HOURS_GRID_WORDS.midnight, HOURS_GRID_WORDS.add, HOURS_GRID_WORDS.changeTitle, HOURS_GRID_WORDS.day, HOURS_GRID_WORDS.from, HOURS_GRID_WORDS.to, CARDS_WORDS.remove]).toEqual([CALENDAR_WORDS.membersOnly, CALENDAR_WORDS.membersHint, CALENDAR_WORDS.midnight, CALENDAR_WORDS.addHours, CALENDAR_WORDS.change, CALENDAR_WORDS.day, CALENDAR_WORDS.from, CALENDAR_WORDS.to, CALENDAR_WORDS.remove]);
    // The two buttons under the calendar name what they do, and no sentence stands beside them (plans/162, the founder, 22 December 2026).
    expect([HOURS_GRID_WORDS.save, NOTIFY_WORDS.cancel]).toEqual(["Save changes", "Cancel"]);
  });

  it("the forms' answers, to the letter", () => {
    expect(CALENDAR_WORDS.choicesSaved).toBe("Your calendar settings were saved. They apply to requests made from now on.");
    expect(CALENDAR_WORDS.hoursRemoved).toBe("Those hours were removed. Calls already booked in them still happen.");
    expect(CALENDAR_WORDS.hoursChanged).toBe("Those hours were changed. Calls already booked in the old hours still happen.");
    expect(CALENDAR_WORDS.offAdded).toBe("Your time off was added. Calls already booked in it still happen; cancel them yourself if you need to.");
    expect(CALENDAR_WORDS.cutSaved).toBe("Your hours were changed, and your members were told what you chose for them. Months that have started go on as they are.");
    expect(CALENDAR_WORDS.hoursSaved).toBe("Your hours are saved. Calls already booked still happen.");
    expect(CALENDAR_WORDS.membersNotYetAdd).toBe("Hours for members only can be added once you can offer a membership. Nothing was added.");
  });

  it("what a save of a date with its own hours is refused with (plans/94), to the letter", () => {
    expect(CALENDAR_WORDS.dayPast).toBe("That date has passed, so its hours cannot be changed. Nothing was saved.");
    expect(CALENDAR_WORDS.dayTooFar).toBe("A date can be given its own hours up to a year ahead. Nothing was saved.");
    expect(dayWords("2026-12-21")).toBe("Monday, December 21");
    expect(dayOverlap("2026-12-21")).toBe("Two of the hours on Monday, December 21 overlap. Nothing was saved.");
    expect(dayTooMany("2026-12-19")).toBe("That is a lot of separate hours for Saturday, December 19. Remove some first. Nothing was saved.");
    // The library says them from here.
    const library = readFileSync("src/lib/booking/calendar.ts", "utf8");
    for (const key of ["dayPast", "dayTooFar"]) expect(library, key).toContain(`CALENDAR_WORDS.${key}`);
  });

  it('the page of her hours is called "Available hours", wherever it is named (the founder, 7 December 2026; before that "Hours and time off")', () => {
    expect(CALENDAR_WORDS.title).toBe("Available hours");
    expect(page).toContain('export const metadata: Metadata = { title: "Available hours" };');
    expect(page).toContain('<h1 className="mt-4 text-2xl font-semibold">Available hours</h1>');
    expect(CALENDAR_WORDS.hoursGone).toBe('Those hours could not be changed. Please look at "Available hours" again.');
    expect(CUT_WORDS.notShorter).toBe('This change does not make your week shorter, so there is nothing to choose for your members. Nothing was changed. You can make it on "Available hours".');
    // The old name, and the opening sentence that went with it, are nowhere any more.
    for (const source of [page, grid, readFileSync("src/lib/booking/calendar.ts", "utf8"), readFileSync("src/lib/app-door/calendar.ts", "utf8"), ...Object.values(CALENDAR_WORDS), ...Object.values(CUT_WORDS).flat()]) {
      expect(source).not.toContain("Hours and time off");
      expect(source).not.toContain("People can ask you for a call in the hours you set here.");
    }
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).toContain('intro: "",');
    // "My calendar" as a name is the calendar of calls on the home page, and nothing here.
    for (const source of [page, grid, ...Object.values(CALENDAR_WORDS), ...Object.values(CUT_WORDS).flat()]) {
      expect(source).not.toContain("Your calendar (");
      expect(source).not.toContain("your calendar page");
      expect(source).not.toContain("look at your calendar again");
    }
    // The everyday word stays.
    expect(CALENDAR_WORDS.choicesSaved).toContain("Your calendar settings were saved.");
    expect(CALENDAR_WORDS.paused).toContain("your calendar cannot be changed");
  });

  it("hours for several days at once: the days are named, and so is the day that overlaps", () => {
    expect(hoursAddedOn([3], false)).toBe("Those hours were added.");
    expect(hoursAddedOn([3], true)).toBe("Those hours were added, for your members only.");
    expect(hoursAddedOn([6, 7], false)).toBe("Those hours were added on Saturday and Sunday.");
    expect(hoursAddedOn([1, 2, 3, 4, 5], false)).toBe("Those hours were added on Monday, Tuesday, Wednesday, Thursday and Friday.");
    expect(hoursAddedOn([1, 3, 5], true)).toBe("Those hours were added on Monday, Wednesday and Friday, for your members only.");
    expect(hoursOverlap(3)).toBe("Those hours overlap hours you already have on Wednesday. Nothing was saved.");
    expect(hoursTooMany(3)).toBe("That is a lot of separate hours for Wednesday. Remove some first. Nothing was saved.");
    // The website's calendar keeps a tick for each day, in the box of a new block for every week.
    expect(grid).toContain('name="weekday"');
  });

  it("the sentences the page writes around a value: the pieces are in its source", () => {
    expect(zoneWords("America/New_York")).toBe("Times are in your calendar's time zone (America/New York). They stay the same for you when the clocks change.");
    for (const piece of ["Times are in your calendar's time zone (", "{noticeChoice(minutes)}", "{weeks} weeks", "{minutes} minutes"]) expect(page).toContain(piece);
    expect(gridZoneWords("America/New_York")).toBe("Times are in your calendar's time zone (America/New York).");
    expect(hoursLine({ weekday: 1, startMinute: 1110, endMinute: 1440 })).toBe("Monday, 6:30 PM to midnight");
    expect(hoursLine({ weekday: 1, startMinute: 0, endMinute: 725 })).toBe("Monday, 12:00 AM to 12:05 PM");
    expect(clockText(65)).toBe("01:05");
    expect([noticeChoice(10), noticeChoice(60), noticeChoice(240), noticeChoice(1440), noticeChoice(2880), horizonChoice(4), breakChoice(2)]).toEqual(["10 minutes", "1 hour", "4 hours", "1 day", "2 days", "4 weeks", "2 minutes"]);
    expect(ownLine({ from: "A", to: "B", hostName: "Maya", waiting: true, freeAgain: "C" })).toBe("A to B: your request to Maya, waiting for an answer. You can be booked again from C.");
    expect(ownLine({ from: "A", to: "B", hostName: "Maya", waiting: false, freeAgain: "C" })).toBe("A to B: your call with Maya. You can be booked again from C.");
    for (const piece of ["your request to ${own.hostName}, waiting for an answer", "your call with ${own.hostName}", "You can be booked again from {inZone(calendar.timeZone, own.freeAgainAt)}."]) expect(page).toContain(piece);
  });

  it("the step for a cut in hours: the website's page and the app are sent the same finished words", () => {
    // One function makes them (`cutAnswer`), from these words; the page's calendar and the app's door both call it.
    const answer = readFileSync("src/lib/booking/cut-answer.ts", "utf8");
    for (const key of ["title", "heading", "allFit", "notAllFit", "noMembers", "keep", "less", "lessTail", "pauseNow", "pauseLater", "openPayment", "after", "save", "cancel"]) expect(answer, key).toContain(`CUT_WORDS.${key}`);
    expect(Object.keys(CUT_WORDS).sort()).toEqual(["after", "allFit", "cancel", "heading", "keep", "less", "lessTail", "noMembers", "notAllFit", "notShorter", "nothingForMembers", "openPayment", "pauseLater", "pauseNow", "save", "savePlain", "title"]);
    // A whole set saved in one step: the page and the app's door both call the one helper that words it.
    expect(answer).toContain("cutAnswer(hostId, cutSetChange(");
    expect(readFileSync("src/app/host/calendar/actions.ts", "utf8")).toContain("cutAnswerForSet(user.id, set, answer.ask)");
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).toContain("cutAnswerForSet(person.id, set, answer.ask)");
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).toContain("cutAnswer(person.id, cutChange(removed, change.add), cut)");
    expect(CUT_WORDS.title).toBe("Fewer hours: what happens to my members");
    expect(CUT_WORDS.save).toBe("Save the new hours and these choices");
    expect(CUT_WORDS.cancel).toBe("Do not change anything");
    expect(cutChange({ weekday: 2, startMinute: 600, endMinute: 720 }, undefined)).toBe("The change: Tuesday, 10:00 AM to 12:00 PM is removed.");
    expect(cutChange({ weekday: 2, startMinute: 600, endMinute: 720 }, { weekday: 3, from: "10:00", to: "00:00", membersOnly: true })).toBe("The change: Tuesday, 10:00 AM to 12:00 PM becomes Wednesday, 10:00 AM to midnight (members only).");
    // A whole set saved in one step (plans/94): every stretch that goes and every one that comes.
    expect(cutSetChange([{ weekday: 1, startMinute: 540, endMinute: 720 }], [])).toBe("The change to your usual week: Monday, 9:00 AM to 12:00 PM is removed.");
    expect(cutSetChange([{ weekday: 1, startMinute: 540, endMinute: 720 }], [{ weekday: 1, startMinute: 600, endMinute: 720 }, { weekday: 2, startMinute: 600, endMinute: 660 }])).toBe(
      "The change to your usual week: Monday, 9:00 AM to 12:00 PM is removed; Monday, 10:00 AM to 12:00 PM is added; Tuesday, 10:00 AM to 11:00 AM is added.",
    );
    expect(cutNeeded(120, 60)).toBe("Your members need 2 hours a month. Your new hours give 1 hour.");
    expect(cutOwed(90)).toBe("Months already paid for do not change: this month you still owe 1 hour 30 minutes.");
    expect(cutInvitations(1, "Ben")).toBe("1 open invitation no longer fits and would be taken back: Ben. They would be told.");
    expect(cutInvitations(2, "")).toBe("2 open invitations no longer fit and would be taken back. They would be told.");
    expect(cutLeaving(1)).toBe("1 member is already leaving and needs no choice.");
    expect(cutMember("Ben", 60)).toBe("Ben: 1 hour a month");
    expect(cutOpenOffer(30)).toBe('Has an open offer of 30 minutes a month. "Keep" leaves it open. "Pause" cancels it.');
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = [...Object.values(CALENDAR_WORDS), ...Object.values(CUT_WORDS).flat()].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});
