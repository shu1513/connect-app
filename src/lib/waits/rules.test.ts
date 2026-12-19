import { afterEach, describe, expect, it, vi } from "vitest";
import { countMarks, dayShort, hourName, markAt, markOf, marksInZone, partsOfMark, readMarks, WAIT_WORDS, weekdaysFrom } from "@/lib/home/wait-hours";
import { calendarEnd, insideMarks, lookAt, readWaitKey, WAIT, waitEmailsAddress, waitKey, waitMessage, type Look } from "./rules";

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
    expect([0, 1, 11, 12, 13, 23].map(hourName)).toEqual(["12 AM", "1 AM", "11 AM", "12 PM", "1 PM", "11 PM"]);
    expect(dayShort(1)).toBe("Mon");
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
    expect(WAIT_WORDS.waiting(1)).toBe("1 person is waiting for a time");
    expect(WAIT_WORDS.waiting(3)).toBe("3 people are waiting for a time");
  });

  it("keeps only the times that start inside a marked hour", () => {
    const wednesdayTwo = Date.parse("2027-01-06T22:00:00Z"); // 2:00 PM in Los Angeles
    const wednesdayTwoThirty = wednesdayTwo + 30 * 60_000;
    const wednesdayThree = wednesdayTwo + HOUR;
    expect(insideMarks([wednesdayTwo, wednesdayTwoThirty, wednesdayThree], [markOf(3, 14)], LA)).toEqual([wednesdayTwo, wednesdayTwoThirty]);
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
