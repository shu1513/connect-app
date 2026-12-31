import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { HOURS_GRID_WORDS } from "@/lib/home/hours-grid-words";
import { HOURS_WORDS, hoursAddedSaid, ownLineSaid } from "@/lib/home/hours-words";
import { LENGTH_WORDS, lengthSaid, noticeSaid } from "@/lib/home/length-words";
import { LIST_WORDS } from "@/lib/home/list-words";
import { NOTIFY_WORDS } from "@/lib/home/notify-words";
import { say } from "@/lib/home/say";
import { TIME_WORDS, weeksSaid } from "@/lib/home/time-words";
import { STATEMENT_WORDS } from "@/lib/payments/statement-words";
import { hoursGridEnglish } from "./hours-grid-web-words";
import { CALENDAR_WORDS, clockText, CUT_WORDS, cutChange, cutSetChange, cutInvitations, cutLeaving, cutMember, cutNeeded, cutOpenOffer, cutOwed, dayWords, hoursLine, zoneWords } from "./calendar-words";
import { HOURS_REFUSALS } from "./hours-refusals";
import { filled } from "./hours-refused";

/** A page's source as its sentences read: line breaks and indentation gone, the two written-out signs put back. */
const read = (path: string) => readFileSync(path, "utf8").replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/\\"/g, '"').replace(/\s+/g, " ");

describe("a host's calendar, as the website and the app both say it", () => {
  // The page, and the words of the calendar she paints her hours on, which the page's calendar says from that file (plans/94).
  // (Those words are the area "hours-grid" since plans/171, part 3, piece 3m; what the calendar and the page both say stands once, in the page's areas "hours" and "hours-terms".)
  const page = `${read("src/app/host/calendar/page.tsx")} ${read("src/lib/home/hours-draft.ts")} ${read("src/lib/home/hours-grid-words.ts")} ${read("src/lib/booking/hours-grid-web-words.ts")}`;
  const grid = read("src/components/hours-grid.tsx");

  it("every sentence of the calendar page that the app says too is in the page's source, to the letter", () => {
    const { choicesSaved, lengthsWrong, lengthsNone, lengthsTooMany, lengthsEndsWrong, lengthsLabel, lengthsMinutes, lengthsMinutesWord, lengthsPrice, addLength, removeLength, shortest, longest, hoursAdded, hoursAddedMembers, hoursRemoved, hoursChanged, hoursGone, membersNotYetAdd, membersNotYetKeep, cutSaved, wentWrong, paused, wentWrongApp, touchesMembers, needsAll, changedMeanwhile, dayPast, dayTooFar, hoursSaved, hoursTitle, remove, ...onThePage } = CALENDAR_WORDS;
    // The page says its own from the area "hours", in the reader's language (plans/171, part 3, piece 3l): it asks for the area
    // and writes none of these sentences itself. The six of the old list of weekly hours are the calendar's words too:
    // each stands once, in the page's areas ("hours", and "hours-terms" for what the tick does), and the calendar reads it there.
    expect(page).toContain('const said = words(language, "hours");');
    // ("From" and "To" stood in the page's "Time off" part until plans/190, where time off moved onto the calendar: they are the calendar's box's now, and "Remove" is the phone app's list's alone.)
    const { membersOnly, change, day, from, to, addHours, midnight, membersHint, ...ownOnes } = onThePage;
    for (const key of Object.keys(ownOnes)) expect(page, key).toContain(`{said.${key}}`);
    expect(page).not.toContain("Time off");
    const areas = `${read("src/lib/home/hours-words.ts")} ${read("src/lib/booking/hours-terms.ts")}`;
    for (const [key, sentence] of Object.entries({ membersOnly, change, day, from, to, remove, addHours, midnight, membersHint })) expect(areas, key).toContain(sentence);
    for (const said of ["sentences.hours.membersOnly", "sentences.hours.change", "sentences.hours.day", "sentences.hours.from", "sentences.hours.to", "sentences.hours.addHours", "sentences.hours.midnight", "sentences.membersHint"]) expect(grid).toContain(said);
    for (const [key, sentence] of Object.entries(ownOnes)) expect(HOURS_WORDS[key as keyof typeof ownOnes], key).toBe(sentence);
    expect([ownOnes.title, ownOnes.noHours, ownOnes.ownTitle, ownOnes.choicesTitle, ownOnes.zoneLabel, ownOnes.horizonLabel, ownOnes.breakLabel, ownOnes.save, remove, from, to]).toEqual([
      "Available hours",
      "You have no hours yet, so nobody can book you.",
      "Taken by my own bookings",
      "My choices",
      "Calendar time zone",
      "How far ahead I can be booked",
      "Break after each call",
      "Save",
      "Remove",
      "From",
      "To",
    ]);
    // "← Hosting" stands once: the page reads the yearly statement's, which had it first.
    expect(STATEMENT_WORDS.back).toBe("← Hosting");
    expect(HOURS_WORDS).not.toHaveProperty("back");
    expect(page).toContain('words(language, "statement").back');
    // No grey sentence under a heading of this page any more (the founder, 18 December 2026): the headings say it.
    for (const gone of ["Changing this moves", "How close to its start", "With a short break", "whatever your hours say", "Nobody can book you at these times"]) expect(page).not.toContain(gone);
    expect(onThePage.noticeLabel).toBe("How soon before a call it can be booked");
    // Her call lengths are a part of their own, which says its words from the shared ones (plans/146-three-typed-call-lengths.md);
    // the two labels of the old lists are only an installed app's now, and the note under them is empty.
    const field = read("src/components/call-lengths-field.tsx");
    expect(page).toContain("<CallLengthsField ");
    for (const word of ["lengthsLabel", "lengthsMinutes", "lengthsMinutesWord", "addLength", "removeLength"]) expect(field, word).toContain(`words.${word}`);
    // "Call lengths I offer", and "minutes" beside each box in place of the two headings (plans/194, part 3; the founder, 30 December 2026).
    expect([lengthsLabel, lengthsMinutes, lengthsMinutesWord, addLength, removeLength]).toEqual(["Call lengths I offer", "Minutes", "minutes", "Add call length", "Remove this length"]);
    expect(field).not.toContain("words.lengthsPrice");
    // The two headings are only an installed phone app's now: the server still sends them, with the new word beside them.
    expect(lengthsPrice).toBe("Price");
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).toMatch(/minutesLabel: said\.lengthsMinutes,\n\s+priceLabel: said\.lengthsPrice,[\s\S]{0,300}minutesWord: said\.lengthsMinutesWord,/);
    expect([shortest, longest]).toEqual(["Shortest call", "Longest call"]);
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).toMatch(/longestLabel: said\.longest,\n\s+hint: "",/);
    expect([lengthsNone, lengthsWrong, lengthsTooMany]).toEqual(["Offer at least one call length.", "A call length is from 5 to 360 minutes.", "Offer up to 3 call lengths."]);
    expect(lengthsEndsWrong).toBe("Choose your shortest and your longest call from the lists. The shortest cannot be longer than the longest.");
    // The forms' answers are read from the file by the website's own actions.
    const actions = readFileSync("src/app/host/calendar/actions.ts", "utf8");
    // (Her hours are saved as one set, with one sentence; the sentences for one stretch added, changed or removed are still the phone app's.)
    // From the three areas now, each in the reader's language: what a save means for booked calls, the page's own, and the refusals.
    for (const said of ['words(language, "hours-terms").choicesSaved', "done.cutSaved : done.hoursSaved", 'words(language, "hours-refusals").wentWrong']) expect(actions).toContain(said);
    const door = readFileSync("src/lib/app-door/calendar.ts", "utf8");
    for (const said of ["said.hoursTitle", 'words(language, "hours-terms").hoursRemoved', 'words(language, "hours-terms").hoursChanged', "NO.hoursGone", "NO.membersNotYetAdd", "NO.membersNotYetKeep"]) expect(door).toContain(said);
    expect(door).toContain("hoursAddedSaid(");
    expect([choicesSaved, lengthsWrong, hoursAdded, hoursAddedMembers, hoursRemoved, hoursChanged, hoursGone, membersNotYetAdd, membersNotYetKeep, cutSaved, wentWrong, paused, wentWrongApp, touchesMembers, needsAll, changedMeanwhile, dayPast, dayTooFar, hoursSaved, hoursTitle].every((one) => one.length > 10)).toBe(true);
    // The calendar she paints on says the same words as the app's list where both say a thing.
    // (Since the pieces were joined they are the same sentences, read from the page's areas: the calendar is handed them, `hoursGridSaidOf`.)
    const handed = hoursGridEnglish();
    expect([handed.hours.membersOnly, handed.membersHint, handed.hours.midnight, handed.hours.addHours, handed.hours.change, handed.hours.day, handed.hours.from, handed.hours.to, CARDS_WORDS.remove]).toEqual([CALENDAR_WORDS.membersOnly, CALENDAR_WORDS.membersHint, CALENDAR_WORDS.midnight, CALENDAR_WORDS.addHours, CALENDAR_WORDS.change, CALENDAR_WORDS.day, CALENDAR_WORDS.from, CALENDAR_WORDS.to, CALENDAR_WORDS.remove]);
    // The two buttons under the calendar name what they do, and no sentence stands beside them (plans/162, the founder, 22 December 2026).
    expect([HOURS_GRID_WORDS.save, NOTIFY_WORDS.cancel]).toEqual(["Save changes", "Cancel"]);
  });

  it("the forms' answers, to the letter", () => {
    expect(CALENDAR_WORDS.choicesSaved).toBe("Your calendar settings were saved. They apply to requests made from now on.");
    expect(CALENDAR_WORDS.hoursRemoved).toBe("Those hours were removed. Calls already booked in them still happen.");
    expect(CALENDAR_WORDS.hoursChanged).toBe("Those hours were changed. Calls already booked in the old hours still happen.");
    expect(CALENDAR_WORDS.cutSaved).toBe("Your hours were changed, and your members were told what you chose for them. Months that have started go on as they are.");
    expect(CALENDAR_WORDS.hoursSaved).toBe("Your hours are saved. Calls already booked still happen.");
    expect(CALENDAR_WORDS.membersNotYetAdd).toBe("Hours for members only can be added once you can offer a membership. Nothing was added.");
  });

  it("what a save of a date with its own hours is refused with (plans/94), to the letter", () => {
    expect(CALENDAR_WORDS.dayPast).toBe("That date has passed, so its hours cannot be changed. Nothing was saved.");
    expect(CALENDAR_WORDS.dayTooFar).toBe("A date can be given its own hours up to a year ahead. Nothing was saved.");
    expect(dayWords("2026-12-21")).toBe("Monday, December 21");
    expect(say(HOURS_REFUSALS.dayOverlap, filled.date("2026-12-21"), "en")).toBe("Two of the hours on Monday, December 21 overlap. Nothing was saved.");
    expect(say(HOURS_REFUSALS.dayTooMany, filled.date("2026-12-19"), "en")).toBe("That is a lot of separate hours for Saturday, December 19. Remove some first. Nothing was saved.");
    // The library says them from the refusals' area.
    const library = readFileSync("src/lib/booking/calendar.ts", "utf8");
    for (const key of ["dayPast", "dayTooFar"]) expect(library, key).toContain(`new CalendarError(NO.${key})`);
    for (const key of ["dayOverlap", "dayTooMany"]) expect(library, key).toContain(`new CalendarError(NO.${key}, filled.date(date.day))`);
  });

  it('the page of her hours is called "Available hours", wherever it is named (the founder, 7 December 2026; before that "Hours and time off")', () => {
    expect(CALENDAR_WORDS.title).toBe("Available hours");
    expect(page).toContain('return { title: words(await viewerLanguage(), "hours").title };');
    expect(page).toContain('<h1 className="mt-4 text-2xl font-semibold">{said.title}</h1>');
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
    const hoursAddedOn = (weekdays: number[], membersOnly: boolean) => hoursAddedSaid(HOURS_WORDS, LIST_WORDS, weekdays, membersOnly, "en");
    expect(hoursAddedOn([3], false)).toBe("Those hours were added.");
    expect(hoursAddedOn([3], true)).toBe("Those hours were added, for your members only.");
    expect(hoursAddedOn([6, 7], false)).toBe("Those hours were added on Saturday and Sunday.");
    expect(hoursAddedOn([1, 2, 3, 4, 5], false)).toBe("Those hours were added on Monday, Tuesday, Wednesday, Thursday and Friday.");
    expect(hoursAddedOn([1, 3, 5], true)).toBe("Those hours were added on Monday, Wednesday and Friday, for your members only.");
    expect(say(HOURS_REFUSALS.hoursOverlap, filled.weekday(3), "en")).toBe("Those hours overlap hours you already have on Wednesday. Nothing was saved.");
    expect(say(HOURS_REFUSALS.hoursTooMany, filled.weekday(3), "en")).toBe("That is a lot of separate hours for Wednesday. Remove some first. Nothing was saved.");
    // The website's calendar keeps a tick for each day, in the box of a new block for every week.
    expect(grid).toContain('name="weekday"');
  });

  it("the sentences the page writes around a value: the pieces are in its source", () => {
    expect(zoneWords("America/New_York")).toBe("Times are in your calendar's time zone (America/New York). They stay the same for you when the clocks change.");
    // A notice, a number of weeks and a break are written by the helpers of the areas "lengths" and "time", in the reader's language.
    // (The page writes no sentence about her time zone any more: the zone itself stands over the calendar, plans/193. The app's hint keeps its sentence.)
    for (const piece of ["{noticeSaid(lengthsSaid, minutes, language)}", '{weeksSaid(words(language, "time"), weeks, language)}', "{lengthSaid(lengthsSaid, minutes, language)}"]) expect(page).toContain(piece);
    expect(hoursLine({ weekday: 1, startMinute: 1110, endMinute: 1440 })).toBe("Monday, 6:30 PM to midnight");
    expect(hoursLine({ weekday: 1, startMinute: 0, endMinute: 725 })).toBe("Monday, 12:00 AM to 12:05 PM");
    expect(clockText(65)).toBe("01:05");
    const noticeChoice = (minutes: number) => noticeSaid(LENGTH_WORDS, minutes, "en");
    expect([noticeChoice(10), noticeChoice(60), noticeChoice(240), noticeChoice(1440), noticeChoice(2880), weeksSaid(TIME_WORDS, 4, "en"), lengthSaid(LENGTH_WORDS, 2, "en")]).toEqual(["10 minutes", "1 hour", "4 hours", "1 day", "2 days", "4 weeks", "2 minutes"]);
    // One of her own bookings: the three moments are written by whoever asks (in her calendar's time zone); here they are A, B and C.
    const [a, b, c] = [new Date(1), new Date(2), new Date(3)];
    const ownLine = (waiting: boolean) => ownLineSaid(HOURS_WORDS, { startsAt: a, endsAt: b, freeAgainAt: c, hostName: "Maya", waiting }, "en", (moment) => "ABC"[moment.getTime() - 1]);
    expect(ownLine(true)).toBe("A to B: your request to Maya, waiting for an answer. You can be booked again from C.");
    expect(ownLine(false)).toBe("A to B: your call with Maya. You can be booked again from C.");
    expect(page).toContain("ownLineParts(said, own, language, written)");
  });

  it("the step for a cut in hours: the website's page and the app are sent the same finished words", () => {
    // One function makes them (`cutAnswer`), from these words; the page's calendar and the app's door both call it.
    // (Since plans/171, piece 3n it reads them in the reader's language, from the areas "fewer-hours" (`step`) and "fewer-hours-terms" (`terms`).)
    const answer = readFileSync("src/lib/booking/cut-answer.ts", "utf8");
    for (const key of ["title", "heading", "allFit", "notAllFit", "noMembers", "keep", "pauseNow", "pauseLater", "save", "cancel"]) expect(answer, key).toContain(`step.${key}`);
    for (const key of ["lessTime", "openPayment", "after"]) expect(answer, key).toContain(`terms.${key}`);
    expect(Object.keys(CUT_WORDS).sort()).toEqual(["after", "allFit", "cancel", "heading", "keep", "less", "lessTail", "noMembers", "notAllFit", "notShorter", "nothingForMembers", "openPayment", "pauseLater", "pauseNow", "save", "savePlain", "title"]);
    // A whole set saved in one step: the page and the app's door both call the one helper that words it.
    expect(answer).toContain("cutAnswer(hostId, cutSetChangeSaid(");
    expect(readFileSync("src/app/host/calendar/actions.ts", "utf8")).toContain("cutAnswerForSet(user.id, set, answer.ask, language)");
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).toContain("cutAnswerForSet(person.id, set, answer.ask, language)");
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).toContain("cutAnswer(person.id, cutChangeSaid(cutSaidIn(language), removed, change.add), cut, language)");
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
