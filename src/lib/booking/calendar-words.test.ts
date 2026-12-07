import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { breakChoice, CALENDAR_WORDS, clockText, CUT_WORDS, cutChange, cutInvitations, cutLeaving, cutMember, cutNeeded, cutOpenOffer, cutOwed, dayOverlap, dayTooMany, dayWords, horizonChoice, hoursAddedOn, hoursLine, hoursOverlap, hoursTooMany, noticeChoice, ownLine, zoneWords, lengthsHintFor } from "./calendar-words";

/** A page's source as its sentences read: line breaks and indentation gone, the two written-out signs put back. */
const read = (path: string) => readFileSync(path, "utf8").replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/\\"/g, '"').replace(/\s+/g, " ");

describe("a host's calendar, as the website and the app both say it", () => {
  const page = read("src/app/host/calendar/page.tsx");
  const cut = read("src/app/host/calendar/cut/page.tsx");

  it("every sentence of the calendar page that the app says too is in the page's source, to the letter", () => {
    const { choicesSaved, lengthsWrong, hoursAdded, hoursAddedMembers, hoursRemoved, hoursChanged, hoursGone, membersNotYetAdd, membersNotYetKeep, offAdded, offRemoved, cutSaved, wentWrong, paused, wentWrongApp, touchesMembers, needsAll, changedMeanwhile, lengthsHint, dayPast, dayTooFar, ...onThePage } = CALENDAR_WORDS;
    for (const [key, sentence] of Object.entries(onThePage)) expect(page, key).toContain(sentence);
    // The note under the call lengths is made here for the host's country (plans/78, piece 2a): the page and the app both ask for it.
    expect(page).toContain("{lengthsHintFor(");
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).toContain("hint: lengthsHintFor(");
    expect(lengthsHint).toBe(lengthsHintFor(30));
    expect(lengthsHintFor(30)).toBe(
      "A customer picks any length between the two, in steps of 5 minutes. The price of a call follows its length: a 5-minute call costs a third of your 15-minute price. Stripe's part of the fee includes 30 cents for each paid call, whatever its length, so on a short call at a low price it takes a larger part. The same 30 cents is taken again each time paid time is added during a call.",
    );
    // A host in Japan, where Stripe has no fixed amount, reads nothing about one; a host in Australia reads her own.
    expect(lengthsHintFor(0)).toBe("A customer picks any length between the two, in steps of 5 minutes. The price of a call follows its length: a 5-minute call costs a third of your 15-minute price.");
    expect(lengthsHintFor(20)).toContain("Stripe's part of the fee includes 20 cents for each paid call");
    // The forms' answers are read from the file by the website's own actions.
    const actions = readFileSync("src/app/host/calendar/actions.ts", "utf8");
    // (The sentence for hours added is chosen by `hoursAddedOn`, by how many days were ticked.)
    expect(actions).toContain("hoursAddedOn(");
    for (const key of ["choicesSaved", "lengthsWrong", "hoursRemoved", "hoursChanged", "hoursGone", "membersNotYetAdd", "membersNotYetKeep", "offAdded", "offRemoved", "cutSaved", "wentWrong"]) expect(actions, key).toContain(`CALENDAR_WORDS.${key}`);
    expect([choicesSaved, lengthsWrong, hoursAdded, hoursAddedMembers, hoursRemoved, hoursChanged, hoursGone, membersNotYetAdd, membersNotYetKeep, offAdded, offRemoved, cutSaved, wentWrong, paused, wentWrongApp, touchesMembers, needsAll, changedMeanwhile, dayPast, dayTooFar].every((one) => one.length > 10)).toBe(true);
  });

  it("the forms' answers, to the letter", () => {
    expect(CALENDAR_WORDS.choicesSaved).toBe("Your calendar settings were saved. They apply to requests made from now on.");
    expect(CALENDAR_WORDS.hoursRemoved).toBe("Those hours were removed. Calls already booked in them still happen.");
    expect(CALENDAR_WORDS.hoursChanged).toBe("Those hours were changed. Calls already booked in the old hours still happen.");
    expect(CALENDAR_WORDS.offAdded).toBe("Your time off was added. Calls already booked in it still happen; cancel them yourself if you need to.");
    expect(CALENDAR_WORDS.cutSaved).toBe("Your hours were changed, and your members were told what you chose for them. Months that have started go on as they are.");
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

  it('the page of weekly hours is called "Hours and time off", wherever it is named (plans/75-easier-to-use.md, choice S)', () => {
    expect(CALENDAR_WORDS.title).toBe("Hours and time off");
    expect(page).toContain('export const metadata: Metadata = { title: "Hours and time off" };');
    expect(CUT_WORDS.back).toBe("Hours and time off (nothing is changed)");
    expect(CALENDAR_WORDS.hoursGone).toBe('Those hours could not be changed. Please look at "Hours and time off" again.');
    expect(CUT_WORDS.notShorter).toBe('This change does not make your week shorter, so there is nothing to choose for your members. Nothing was changed. You can make it on "Hours and time off".');
    // "Your calendar" as a name is the calendar of calls on the home page, and nothing here.
    for (const source of [page, cut, ...Object.values(CALENDAR_WORDS), ...Object.values(CUT_WORDS).flat()]) {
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
    // The website's form: a tick for each day, all sent under one name, read as a list.
    expect(page).toContain('<input name="weekday" type="checkbox" value={i + 1}');
    expect(readFileSync("src/app/host/calendar/actions.ts", "utf8")).toContain('formData.getAll("weekday")');
  });

  it("the sentences the page writes around a value: the pieces are in its source", () => {
    expect(zoneWords("America/New_York")).toBe("Times are in your calendar's time zone (America/New York). They stay the same for you when the clocks change.");
    for (const piece of ["Times are in your calendar's time zone (", "). They stay the same for you when the clocks change.", "{hoursLine(h)}", '{hours / 24} {hours === 24 ? "day" : "days"}', "{weeks} weeks", "{minutes} minutes"]) expect(page).toContain(piece);
    expect(hoursLine({ weekday: 1, startMinute: 1110, endMinute: 1440 })).toBe("Monday, 6:30 PM to midnight");
    expect(hoursLine({ weekday: 1, startMinute: 0, endMinute: 725 })).toBe("Monday, 12:00 AM to 12:05 PM");
    expect(clockText(65)).toBe("01:05");
    expect([noticeChoice(24), noticeChoice(48), horizonChoice(4), breakChoice(2)]).toEqual(["1 day", "2 days", "4 weeks", "2 minutes"]);
    expect(ownLine({ from: "A", to: "B", hostName: "Maya", waiting: true, freeAgain: "C" })).toBe("A to B: your request to Maya, waiting for an answer. You can be booked again from C.");
    expect(ownLine({ from: "A", to: "B", hostName: "Maya", waiting: false, freeAgain: "C" })).toBe("A to B: your call with Maya. You can be booked again from C.");
    for (const piece of ["your request to ${own.hostName}, waiting for an answer", "your call with ${own.hostName}", "You can be booked again from {inZone(calendar.timeZone, own.freeAgainAt)}."]) expect(page).toContain(piece);
  });

  it("the step for a cut in hours: its sentences are in that page's source", () => {
    const { after, back, less, ...plain } = CUT_WORDS;
    for (const [key, sentence] of Object.entries(plain)) expect(cut, key).toContain(sentence);
    for (const sentence of after) expect(cut).toContain(sentence);
    expect(cut).toContain(`← ${back}`);
    expect(cut).toContain(`/> ${less}`);
    expect(cutChange({ weekday: 2, startMinute: 600, endMinute: 720 }, undefined)).toBe("The change: Tuesday, 10:00 AM to 12:00 PM is removed.");
    expect(cutChange({ weekday: 2, startMinute: 600, endMinute: 720 }, { weekday: 3, from: "10:00", to: "00:00", membersOnly: true })).toBe("The change: Tuesday, 10:00 AM to 12:00 PM becomes Wednesday, 10:00 AM to midnight (members only).");
    expect(cutNeeded(120, 60)).toBe("Your members need 2 hours a month from their next payment on. With these hours you offer 1 hour.");
    expect(cutOwed(90)).toContain("This month you still owe 1 hour 30 minutes. Months that have already started go on whatever you choose here");
    expect(cutInvitations(1, "Ben")).toBe("1 open invitation no longer fits and is taken back: Ben. They are told. Invitations give way before members.");
    expect(cutInvitations(2, "")).toBe("2 open invitations no longer fit and are taken back. They are told. Invitations give way before members.");
    expect(cutLeaving(1)).toBe("1 member whose renewal is already stopped is leaving anyway and need no choice.");
    expect(cutMember("Ben", 60)).toBe("Ben: 1 hour a month");
    expect(cutOpenOffer(30)).toBe('Has an open offer of 30 minutes a month from an earlier cut. "Keep" leaves them with that offer; "pause" takes it back.');
    for (const piece of ["Your members need {timeWords(cut.needed)} a month from their next payment on. With these hours you offer {timeWords(cut.hoursAfter)}.", "This month you still owe {timeWords(cut.owedThisMonth)}. Months that have already started go on whatever you choose here, so for a while you may owe more than your new hours hold. Nobody loses anything in the middle of a month they paid for.", "open invitation no longer fits and is", "open invitations no longer fit and are", "They are told. Invitations give way before members.", "member whose renewal is already stopped is", "leaving anyway and need no choice.", "Has an open offer of {timeWords(member.openOfferMinutes)} a month from an earlier cut.", "{timeWords(member.minutes)} a month"]) expect(cut).toContain(piece);
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = [...Object.values(CALENDAR_WORDS), ...Object.values(CUT_WORDS).flat()].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});
