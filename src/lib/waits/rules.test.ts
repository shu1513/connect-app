import { afterEach, describe, expect, it, vi } from "vitest";

// Nothing is read from the database here: the file the moment writer builds on (`whenFor`'s) opens it.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { translated } from "@/lib/home/translated";
import { momentWritten } from "@/lib/moment-written";
import { blockPulled, blocksOf, blockTimes, countMarks, dayShort, hourName, markAt, markOf, marksInZone, partsOfMark, readMarks, sameMarks, WAIT_WORDS, weekdaysFrom, wholeDayNeeded, withBlockPulled, withoutBlock, withStretch } from "@/lib/home/wait-hours";
import { WAIT_EMAIL } from "./email-words";
import { calendarEnd, insideMarks, lookAt, markedNow, markedUntil, nowKey, nowNotSent, readWaitKey, WAIT, waitEmailsAddress, waitKey, waitMessage, type Look } from "./rules";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
// Monday 4 January 2027, 9:00 AM in Los Angeles.
const NOW = Date.parse("2027-01-04T17:00:00Z");
const LA = "America/Los_Angeles";

/** A look with nothing known, nothing told, and a calendar that ends four weeks on, unless said otherwise. */
function look(over: Partial<Look>): Look {
  return { matching: [], known: [], lookedUntil: NOW + 28 * DAY, calendarEnd: NOW + 28 * DAY, lengthMs: 30 * 60_000, toldAt: null, now: NOW, ...over };
}

describe("the marks of a week", () => {
  it("counts hours from Monday midnight", () => {
    expect(markOf(1, 0)).toBe(0);
    expect(markOf(3, 14)).toBe(62);
    expect(markOf(7, 23)).toBe(167);
    expect(partsOfMark(62)).toEqual({ weekday: 3, hour: 14 });
  });

  it("finds the mark of a moment on a person's own clock", () => {
    // 17:00 UTC on a Monday is 9 AM in Los Angeles and noon in New York.
    expect(markAt(NOW, LA)).toBe(markOf(1, 9));
    expect(markAt(NOW, "America/New_York")).toBe(markOf(1, 12));
    // Late on Sunday in Los Angeles is already Monday in UTC.
    expect(markAt(Date.parse("2027-01-04T07:30:00Z"), LA)).toBe(markOf(7, 23));
    expect(markAt(NOW, "Not/AZone")).toBeNull();
  });

  it("reads the weekday also where the device hands it over as plain text, as the phones do", () => {
    const real = Intl.DateTimeFormat.prototype.formatToParts;
    const asThePhones = vi.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockImplementation(function (this: Intl.DateTimeFormat, date) {
      return real.call(this, date).map((part) => (part.type === "weekday" ? { ...part, type: "literal" as const } : part));
    });
    try {
      expect(markAt(NOW, LA)).toBe(markOf(1, 9));
      expect(marksInZone([markOf(3, 17)], "America/New_York", LA, NOW)).toEqual([markOf(3, 14)]);
    } finally {
      asThePhones.mockRestore();
    }
  });

  it("reads only a list of whole hours of a week", () => {
    expect(readMarks("[62, 3, 62]")).toEqual([3, 62]);
    expect(readMarks([167, 0])).toEqual([0, 167]);
    expect(readMarks("[]")).toBeNull();
    expect(readMarks("[168]")).toBeNull();
    expect(readMarks("[1.5]")).toBeNull();
    expect(readMarks("[-1]")).toBeNull();
    expect(readMarks("nonsense")).toBeNull();
    expect(readMarks({ 0: 1 })).toBeNull();
    expect(readMarks(Array.from({ length: 169 }, () => 1))).toBeNull();
  });

  it("names hours and days, and orders a week from its first day", () => {
    expect([0, 1, 11, 12, 13, 23].map((hour) => hourName(hour, "en"))).toEqual(["12 AM", "1 AM", "11 AM", "12 PM", "1 PM", "11 PM"]);
    expect(dayShort(1, "en")).toBe("Mon");
    expect(weekdaysFrom(0)).toEqual([7, 1, 2, 3, 4, 5, 6]);
    expect(weekdaysFrom(1)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("reads marks on another clock", () => {
    // Wednesday 2 PM in Los Angeles is Wednesday 5 PM in New York, and Thursday 7 AM in Tokyo.
    expect(marksInZone([markOf(3, 14)], LA, "America/New_York", NOW)).toEqual([markOf(3, 17)]);
    expect(marksInZone([markOf(3, 14)], LA, "Asia/Tokyo", NOW)).toEqual([markOf(4, 7)]);
    // Sunday 11 PM in Los Angeles is Monday 2 AM in New York: around the end of the week.
    expect(marksInZone([markOf(7, 23)], LA, "America/New_York", NOW)).toEqual([markOf(1, 2)]);
    // A clock half an hour off: the hour the marked hour begins in.
    expect(marksInZone([markOf(3, 14)], LA, "Asia/Kolkata", NOW)).toEqual([markOf(4, 3)]);
    expect(marksInZone([5, 62], LA, LA, NOW)).toEqual([5, 62]);
    // The week the clocks go forward in Los Angeles has no Sunday 2 AM: the mark is found a week later, not lost.
    expect(marksInZone([markOf(7, 2), markOf(3, 14)], LA, "America/New_York", Date.parse("2027-03-08T17:00:00Z"))).toEqual([markOf(3, 17), markOf(7, 5)]);
  });

  it("counts for a host how many people marked each hour, on her clock", () => {
    const people = [
      { marks: [markOf(3, 14), markOf(4, 16)], timeZone: LA },
      // Wednesday 5 PM in New York is Wednesday 2 PM for a host in Los Angeles.
      { marks: [markOf(3, 17)], timeZone: "America/New_York" },
      { marks: [markOf(3, 14)], timeZone: LA },
    ];
    expect(countMarks(people, LA, NOW)).toEqual({ [markOf(3, 14)]: 3, [markOf(4, 16)]: 1 });
    expect(countMarks([], LA, NOW)).toEqual({});
    // Clocks half an hour apart: 2 PM in Kolkata is 12:30 to 1:30 AM in Los Angeles in winter, and counts in both hours. Once for one person.
    const winter = Date.parse("2026-12-21T17:00:00Z");
    expect(countMarks([{ marks: [markOf(3, 14)], timeZone: "Asia/Kolkata" }], LA, winter)).toEqual({ [markOf(3, 0)]: 1, [markOf(3, 1)]: 1 });
    expect(countMarks([{ marks: [markOf(3, 14), markOf(3, 15)], timeZone: "Asia/Kolkata" }], LA, winter)).toEqual({ [markOf(3, 0)]: 1, [markOf(3, 1)]: 1, [markOf(3, 2)]: 1 });
    expect(WAIT_WORDS.waiting(1)).toBe("1 person is waiting for a time with you");
    expect(WAIT_WORDS.waiting(3)).toBe("3 people are waiting for a time with you");
    // The part the row draws in bold is how the sentence begins.
    for (const people of [1, 3, 12]) expect(WAIT_WORDS.waiting(people).startsWith(`${WAIT_WORDS.waitingPeople(people)} `)).toBe(true);
    expect([WAIT_WORDS.waitingPeople(1), WAIT_WORDS.waitingPeople(12)]).toEqual(["1 person", "12 people"]);
  });

  it("keeps only the times that start inside a marked hour", () => {
    const wednesdayTwo = Date.parse("2027-01-06T22:00:00Z"); // 2:00 PM in Los Angeles
    const wednesdayTwoThirty = wednesdayTwo + 30 * 60_000;
    const wednesdayThree = wednesdayTwo + HOUR;
    expect(insideMarks([wednesdayTwo, wednesdayTwoThirty, wednesdayThree], [markOf(3, 14)], LA)).toEqual([wednesdayTwo, wednesdayTwoThirty]);
  });
});

describe("the small week as blocks (plans/150)", () => {
  const WED = 3;
  const wed = (...hours: number[]) => hours.map((hour) => markOf(WED, hour));

  it("draws a run of marked hours as one block, each weekday by itself", () => {
    expect(blocksOf(wed(14, 15, 16, 20), WED)).toEqual([{ from: 14, to: 17 }, { from: 20, to: 21 }]);
    expect(blocksOf(wed(14), 4)).toEqual([]);
    // Wednesday 11 PM and Thursday midnight touch on the clock, and are two blocks: a block does not cross midnight.
    const overNight = [markOf(WED, 23), markOf(4, 0)];
    expect(blocksOf(overNight, WED)).toEqual([{ from: 23, to: 24 }]);
    expect(blocksOf(overNight, 4)).toEqual([{ from: 0, to: 1 }]);
    expect(blocksOf(Array.from({ length: 24 }, (_, hour) => markOf(WED, hour)), WED)).toEqual([{ from: 0, to: 24 }]);
  });

  it("adds a painted stretch whichever way it was dragged, and joins what it touches", () => {
    expect(withStretch([], WED, 14, 16)).toEqual(wed(14, 15, 16));
    expect(withStretch([], WED, 16, 14)).toEqual(wed(14, 15, 16));
    expect(withStretch([], WED, 14, 14)).toEqual(wed(14));
    expect(blocksOf(withStretch(wed(14, 15), WED, 16, 16), WED)).toEqual([{ from: 14, to: 17 }]);
    // Another weekday's hours are left alone, and nothing is marked outside the day.
    expect(withStretch([markOf(1, 9)], WED, -3, 40)).toEqual([markOf(1, 9), ...Array.from({ length: 24 }, (_, hour) => markOf(WED, hour))]);
  });

  it("takes one block away and leaves the others", () => {
    expect(withoutBlock([markOf(1, 14), ...wed(14, 15, 16, 20)], WED, { from: 14, to: 17 })).toEqual([markOf(1, 14), ...wed(20)]);
  });

  it("pulls an edge by whole hours, never shorter than one hour, never out of the hours drawn", () => {
    const block = { from: 14, to: 17 };
    expect(blockPulled(block, "end", 18.6)).toEqual({ from: 14, to: 19 });
    expect(blockPulled(block, "end", 9)).toEqual({ from: 14, to: 15 });
    expect(blockPulled(block, "start", 12.4)).toEqual({ from: 12, to: 17 });
    expect(blockPulled(block, "start", 23)).toEqual({ from: 16, to: 17 });
    expect(blockPulled(block, "end", 30)).toEqual({ from: 14, to: 24 });
    expect(blockPulled(block, "end", 30, { from: 7, to: 22 })).toEqual({ from: 14, to: 22 });
    expect(blockPulled(block, "start", 2, { from: 7, to: 22 })).toEqual({ from: 7, to: 17 });
  });

  it("works a pull out from the marks as they stood, so pulling back undoes it", () => {
    const before = wed(10, 11, 14, 15, 16);
    const block = { from: 14, to: 17 };
    // Pulled up over the block before it: the two are one.
    const joined = withBlockPulled(before, WED, block, blockPulled(block, "start", 11));
    expect(blocksOf(joined, WED)).toEqual([{ from: 10, to: 17 }]);
    // Pulled back within the same pull: as before.
    expect(withBlockPulled(before, WED, block, blockPulled(block, "start", 14))).toEqual(before);
    expect(withBlockPulled(before, WED, block, blockPulled(block, "end", 15))).toEqual(wed(10, 11, 14));
  });

  it("knows a change from no change", () => {
    expect(sameMarks([3, 1, 2], [1, 2, 3])).toBe(true);
    expect(sameMarks([1, 2], [1, 2, 3])).toBe(false);
    expect(sameMarks([], [])).toBe(true);
  });

  it("draws the whole day only when an hour lies outside 7 AM to 10 PM", () => {
    expect(wholeDayNeeded(wed(7, 21))).toBe(false);
    expect(wholeDayNeeded(wed(6))).toBe(true);
    // A block that ends at 10 PM fits; an hour that begins at 10 PM does not.
    expect(wholeDayNeeded(wed(22))).toBe(true);
    expect(wholeDayNeeded([])).toBe(false);
  });

  it("names a block by its two times, midnight included, and a block of one hour by its beginning", () => {
    expect(blockTimes({ from: 14, to: 17 }, "en")).toEqual(["2 PM", "5 PM"]);
    expect(blockTimes({ from: 22, to: 24 }, "en")).toEqual(["10 PM", "12 AM"]);
    expect(blockTimes({ from: 0, to: 12 }, "en")).toEqual(["12 AM", "12 PM"]);
    expect(blockTimes({ from: 23, to: 24 }, "en")).toEqual(["11 PM"]);
  });
});

describe("where a host's calendar ends", () => {
  it("is the start of the day after its last one, on her clock", () => {
    // Four weeks from Monday 4 January: Monday 1 February, midnight in Los Angeles.
    expect(calendarEnd(new Date(NOW), LA, 4)).toBe(Date.parse("2027-02-01T08:00:00Z"));
    // The same moment is already Tuesday in Tokyo, so her calendar ends a day later there.
    expect(calendarEnd(new Date(NOW), "Asia/Tokyo", 4)).toBe(Date.parse("2027-02-01T15:00:00Z"));
  });
});

describe("one look for one waiting person", () => {
  const wed = NOW + 2 * DAY;
  const thu = NOW + 3 * DAY;
  const far = NOW + 20 * DAY;

  it("tells of two times that open together in one message", () => {
    const looked = lookAt(look({ matching: [thu, wed] }));
    expect(looked.tell).toBe(true);
    expect(looked.news).toEqual([wed, thu]);
    expect(looked.known).toEqual([wed, thu]);
  });

  it("says nothing about a time he already knows", () => {
    const looked = lookAt(look({ matching: [wed], known: [wed] }));
    expect(looked.tell).toBe(false);
    expect(looked.news).toEqual([]);
    expect(looked.known).toEqual([wed]);
  });

  it("tells of a cancellation tomorrow while a far time is known", () => {
    const looked = lookAt(look({ matching: [wed, far], known: [far] }));
    expect(looked.tell).toBe(true);
    expect(looked.news).toEqual([wed]);
  });

  it("forgets a time that closed, so that it is news when it opens again", () => {
    const closed = lookAt(look({ matching: [], known: [wed] }));
    expect(closed.known).toEqual([]);
    expect(closed.tell).toBe(false);
    const again = lookAt(look({ matching: [wed], known: closed.known }));
    expect(again.tell).toBe(true);
  });

  it("holds news back for 24 hours after a message, and still saves what closed", () => {
    const toldAt = NOW - 2 * HOUR;
    const looked = lookAt(look({ matching: [thu], known: [wed], toldAt }));
    expect(looked.tell).toBe(false);
    expect(looked.news).toEqual([thu]);
    // Wednesday closed: forgotten. Thursday is news and stays out of what he knows.
    expect(looked.known).toEqual([]);
    // A day later it is told, if it is still open.
    const later = lookAt(look({ matching: [thu], known: looked.known, toldAt, now: toldAt + WAIT.tellEveryMs }));
    expect(later.tell).toBe(true);
    expect(later.news).toEqual([thu]);
  });

  it("notices a known time that closed and opened again inside the 24 hours", () => {
    const toldAt = NOW - HOUR;
    const closed = lookAt(look({ matching: [], known: [wed], toldAt }));
    const reopened = lookAt(look({ matching: [wed], known: closed.known, toldAt }));
    expect(reopened.news).toEqual([wed]);
    expect(reopened.tell).toBe(false);
  });

  describe("the far end of her calendar", () => {
    const oldEnd = NOW + 28 * DAY;
    const newEnd = oldEnd + DAY;
    const newDay = oldEnd + 10 * HOUR;

    it("is no news while he has a time to take", () => {
      const looked = lookAt(look({ matching: [far, newDay], known: [far], lookedUntil: oldEnd, calendarEnd: newEnd }));
      expect(looked.tell).toBe(false);
      expect(looked.news).toEqual([]);
      expect(looked.known).toEqual([far, newDay]);
      expect(looked.lookedUntil).toBe(newEnd);
    });

    it("is news when nothing else is open in his hours", () => {
      const looked = lookAt(look({ matching: [newDay], known: [], lookedUntil: oldEnd, calendarEnd: newEnd }));
      expect(looked.tell).toBe(true);
      expect(looked.news).toEqual([newDay]);
    });

    it("counts a call that only now fits before the end as come into view", () => {
      // It starts before the old end but would have run past it.
      const lastSlot = oldEnd - 10 * 60_000;
      const looked = lookAt(look({ matching: [far, lastSlot], known: [far], lookedUntil: oldEnd, calendarEnd: newEnd }));
      expect(looked.news).toEqual([]);
      expect(looked.known).toEqual([far, lastSlot]);
    });

    it("still tells of a cancellation on the day the far end moves", () => {
      const looked = lookAt(look({ matching: [wed, far, newDay], known: [far], lookedUntil: oldEnd, calendarEnd: newEnd }));
      expect(looked.tell).toBe(true);
      expect(looked.news).toEqual([wed]);
      // Once told, he knows of everything that matches.
      expect(looked.known).toEqual([wed, far, newDay]);
    });
  });

  it("tells a host's whole new day as one message", () => {
    const day = [wed, wed + HOUR, wed + 2 * HOUR, wed + 3 * HOUR, wed + 4 * HOUR];
    const looked = lookAt(look({ matching: day }));
    expect(looked.tell).toBe(true);
    expect(looked.news).toHaveLength(5);
  });
});

describe("the message", () => {
  const wed = Date.parse("2027-01-06T22:00:00Z");
  const thu = Date.parse("2027-01-08T00:00:00Z");

  it("names one time in the subject", () => {
    const message = waitMessage("Maya", [wed], LA);
    expect(message.subject).toBe("Maya has a time open: Wed, Jan 6, 2:00 PM PST");
    expect(message.text).toBe("Maya has a time open:\n\nWed, Jan 6, 2:00 PM PST");
  });

  it("names several, the earliest first, and counts the rest", () => {
    const message = waitMessage("Maya", [thu, wed], LA);
    expect(message.subject).toBe("Maya has 2 times open");
    expect(message.text).toBe("Maya has times open:\n\nWed, Jan 6, 2:00 PM PST\nThu, Jan 7, 4:00 PM PST");
    const many = waitMessage("Maya", [wed, wed + HOUR, wed + 2 * HOUR, wed + 3 * HOUR, wed + 4 * HOUR], LA);
    expect(many.text.endsWith("\nand 2 more")).toBe(true);
    expect(many.text.split("\n")).toHaveLength(6);
  });

  it("a count is written as it always was: no comma in a thousand, and \"1 more\" like \"2 more\"", () => {
    const starts = (count: number) => Array.from({ length: count }, (_, place) => wed + place * HOUR);
    expect(waitMessage("Maya", starts(2688), LA).subject).toBe("Maya has 2688 times open");
    expect(waitMessage("Maya", starts(2688), LA).text.endsWith("\nand 2685 more")).toBe(true);
    expect(waitMessage("Maya", starts(4), LA).text.endsWith("\nand 1 more")).toBe(true);
    // Three are written out, so exactly three have no last line.
    expect(waitMessage("Maya", starts(3), LA).text.split("\n")).toHaveLength(5);
    // A name is put in as it is, whatever it holds.
    expect(waitMessage("{host} & Co", [wed], LA).subject).toBe("{host} & Co has a time open: Wed, Jan 6, 2:00 PM PST");
  });

  it("an English time is to the letter the fixed American form it was written in before there were languages", () => {
    /** What `timeLine` wrote until plans/171, part 5. */
    const before = (start: number, timeZone: string) => new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(start));
    const moments = ["2026-12-01T07:15:00Z", "2026-07-04T16:00:00Z", "2026-03-08T07:30:00Z", "2026-11-01T06:00:00Z", "2026-12-31T23:59:00Z", "2028-02-29T12:00:00Z"].map((at) => Date.parse(at));
    let compared = 0;
    for (const timeZone of [LA, "America/New_York", "America/Sao_Paulo", "Europe/London", "Europe/Berlin", "Asia/Kolkata", "Asia/Kathmandu", "Asia/Tokyo", "Pacific/Auckland", "UTC"]) {
      for (const moment of moments) {
        const message = waitMessage("Maya", [moment], timeZone);
        expect(message.subject, `${timeZone} ${moment}`).toBe(`Maya has a time open: ${before(moment, timeZone)}`);
        expect(message.text).toBe(`Maya has a time open:\n\n${before(moment, timeZone)}`);
        compared++;
      }
    }
    expect(compared).toBe(60);
  });

  it("naming English is the same as naming nothing", () => {
    for (const news of [[wed], [thu, wed], [wed, wed + HOUR, wed + 2 * HOUR, wed + 3 * HOUR]]) expect(waitMessage("Maya", news, LA, { words: WAIT_EMAIL, language: "en" })).toEqual(waitMessage("Maya", news, LA));
  });

  describe("for a German receiver (made-up translations, blanks in another order)", () => {
    const BERLIN = "Europe/Berlin";
    const GERMAN = translated(WAIT_EMAIL, {
      subjectOne: [WAIT_EMAIL.subjectOne, "{time}: frei bei {host}"],
      subjectMany: [WAIT_EMAIL.subjectMany, "{count, plural, one {{count} freier Termin} other {{count} freie Termine}} bei {host}"],
      one: [WAIT_EMAIL.one, "Bei {host} ist ein Termin frei:"],
      many: [WAIT_EMAIL.many, "Bei {host} sind Termine frei:"],
      more: [WAIT_EMAIL.more, "{more, plural, one {und {more} weiterer} other {und {more} weitere}}"],
    });
    const german = (moment: number) => momentWritten({ timeZone: BERLIN }, "de", new Date(moment), { day: "short" });

    it("one time: the German sentences, and the time in German on the clock his marks are in", () => {
      const message = waitMessage("Maya", [wed], BERLIN, { words: GERMAN, language: "de" });
      expect(german(wed)).toContain("Mi., 6. Jan.");
      expect(german(wed)).toContain("23:00");
      expect(message.subject).toBe(`${german(wed)}: frei bei Maya`);
      expect(message.text).toBe(`Bei Maya ist ein Termin frei:\n\n${german(wed)}`);
      expect(`${message.subject}${message.text}`).not.toMatch(/Wed|PM|PST|open/);
    });

    it("several: counted by the German forms, the earliest first", () => {
      const message = waitMessage("Maya", [thu, wed], BERLIN, { words: GERMAN, language: "de" });
      expect(message.subject).toBe("2 freie Termine bei Maya");
      expect(message.text).toBe(`Bei Maya sind Termine frei:\n\n${german(wed)}\n${german(thu)}`);
      const four = waitMessage("Maya", [wed, wed + HOUR, wed + 2 * HOUR, wed + 3 * HOUR], BERLIN, { words: GERMAN, language: "de" });
      expect(four.text.endsWith("\nund 1 weiterer")).toBe(true);
      const five = waitMessage("Maya", [wed, wed + HOUR, wed + 2 * HOUR, wed + 3 * HOUR, wed + 4 * HOUR], BERLIN, { words: GERMAN, language: "de" });
      expect(five.text.endsWith("\nund 2 weitere")).toBe(true);
      expect(five.text.split("\n")).toHaveLength(6);
    });

    it("a time follows the sentence it stands in or under: English while that one still waits for its translation", () => {
      // Only the heading over several times is translated so far.
      const some = translated(WAIT_EMAIL, { many: [WAIT_EMAIL.many, "Bei {host} sind Termine frei:"] });
      const one = waitMessage("Maya", [wed], BERLIN, { words: some, language: "de" });
      expect(one.subject).toBe("Maya has a time open: Wed, Jan 6, 11:00 PM GMT+1");
      expect(one.text).toBe("Maya has a time open:\n\nWed, Jan 6, 11:00 PM GMT+1");
      const two = waitMessage("Maya", [wed, thu], BERLIN, { words: some, language: "de" });
      expect(two.subject).toBe("Maya has 2 times open");
      expect(two.text).toBe(`Bei Maya sind Termine frei:\n\n${german(wed)}\n${german(thu)}`);
    });
  });

  it("has a key that names the wait and the moment", () => {
    const id = "0b9d1c5e-3a65-4c1e-9a53-5d1f0d0f6a11";
    const key = waitKey(id, new Date(NOW));
    expect(readWaitKey(key)).toEqual({ waitId: id, toldAt: NOW });
    expect(readWaitKey("kept-time:x:kept")).toBeNull();
  });
});

describe("the email's postal address", () => {
  const before = process.env.TIME_OPENS_EMAILS_ADDRESS;
  afterEach(() => {
    if (before === undefined) delete process.env.TIME_OPENS_EMAILS_ADDRESS;
    else process.env.TIME_OPENS_EMAILS_ADDRESS = before;
  });

  it("is none until it is set, and is tidied", () => {
    delete process.env.TIME_OPENS_EMAILS_ADDRESS;
    expect(waitEmailsAddress()).toBeNull();
    process.env.TIME_OPENS_EMAILS_ADDRESS = "   ";
    expect(waitEmailsAddress()).toBeNull();
    process.env.TIME_OPENS_EMAILS_ADDRESS = " 1 Main Street,\n Springfield ";
    expect(waitEmailsAddress()).toBe("1 Main Street, Springfield");
  });

  it("does not switch the follower emails on", async () => {
    const { followEmailsOn } = await import("@/lib/follows/rules");
    const follow = process.env.FOLLOW_EMAILS_ADDRESS;
    delete process.env.FOLLOW_EMAILS_ADDRESS;
    process.env.TIME_OPENS_EMAILS_ADDRESS = "1 Main Street";
    expect(followEmailsOn()).toBe(false);
    if (follow !== undefined) process.env.FOLLOW_EMAILS_ADDRESS = follow;
  });
});

describe("she is available now, inside the hours he marked (plans/160)", () => {
  // NOW is Monday 9:00 AM in Los Angeles.
  const mondayMorning = [markOf(1, 9), markOf(1, 10), markOf(1, 11)];

  it("this moment is inside his hours only on the clock his marks are in", () => {
    expect(markedNow(mondayMorning, LA, NOW)).toBe(true);
    expect(markedNow(mondayMorning, LA, NOW + 59 * 60_000)).toBe(true);
    // 8:59 AM, a minute before his first hour.
    expect(markedNow(mondayMorning, LA, NOW - 60_000)).toBe(false);
    // The same moment is noon in New York, which he did not mark.
    expect(markedNow(mondayMorning, "America/New_York", NOW)).toBe(false);
    expect(markedNow(mondayMorning, "Not/AZone", NOW)).toBe(false);
    expect(markedNow([], LA, NOW)).toBe(false);
  });

  it("his hours end at the first hour he did not mark", () => {
    // 9:20 AM, in a run of three hours: until noon.
    expect(markedUntil(mondayMorning, LA, NOW + 20 * 60_000)).toBe(NOW + 3 * HOUR);
    expect(markedUntil([markOf(1, 9)], LA, NOW)).toBe(NOW + HOUR);
    expect(markedUntil(mondayMorning, LA, NOW - 60_000)).toBeNull();
    // A run goes on over midnight, and from Sunday night into Monday morning.
    const sundayNight = Date.parse("2027-01-04T07:30:00Z");
    expect(markedUntil([markOf(7, 23), markOf(1, 0), markOf(1, 1)], LA, sundayNight)).toBe(Date.parse("2027-01-04T07:00:00Z") + 3 * HOUR);
    // The whole week marked: no end to find, so a week on.
    expect(markedUntil(Array.from({ length: 168 }, (_, mark) => mark), LA, NOW)).toBeGreaterThanOrEqual(NOW + 168 * HOUR);
    // A clock half an hour off the world's: 2 PM in Kolkata begins at 08:30 UTC, and that hour ends at 09:30 UTC.
    expect(markedUntil([markOf(1, 14)], "Asia/Kolkata", Date.parse("2027-01-04T08:40:00Z"))).toBe(Date.parse("2027-01-04T09:30:00Z"));
    // The night the clocks go forward in Los Angeles (14 March 2027): 1 AM to 4 AM marked is two real hours, not three.
    expect(markedUntil([markOf(7, 1), markOf(7, 2), markOf(7, 3)], LA, Date.parse("2027-03-14T09:10:00Z"))).toBe(Date.parse("2027-03-14T11:00:00Z"));
  });

  it("one stretch she is available in makes one notification, and one that never reached him does not count", () => {
    expect(nowKey("host-1", "p-1")).toBe(nowKey("host-1", "p-1"));
    expect(nowKey("host-1", "p-1")).not.toBe(nowKey("host-1", "p-2"));
    expect(nowKey("host-1", "p-1")).not.toBe(nowKey("host-2", "p-1"));
    // A try after one that was dropped unsent has a key of its own.
    expect(nowKey("host-1", "p-1", 0)).toBe(nowKey("host-1", "p-1"));
    expect(nowKey("host-1", "p-1", 1)).not.toBe(nowKey("host-1", "p-1"));
    expect(WAIT.nowTries).toBe(3);
    expect(["not_wanted", "expired", "refused"].every(nowNotSent)).toBe(true);
    expect(["queued", "sending", "taken", "accepted", "unknown"].some(nowNotSent)).toBe(false);
    expect(WAIT.nowEveryMs).toBe(24 * HOUR);
  });
});
