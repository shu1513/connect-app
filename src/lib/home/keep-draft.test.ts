import { describe, expect, it } from "vitest";
import { fieldOfStart, isBefore, partsOf, startAt, startOfField, startPressed, touchesTaken } from "./keep-draft";

// Anna keeps a time for Ben. Thursday, December 10, 2026.
const THURSDAY = "2026-12-10";
const FRIDAY = "2026-12-11";

describe("the calendar a host chooses a kept time on (plans/97)", () => {
  it("the typed field and the block hold the same time", () => {
    expect(startOfField("2026-12-10T15:00")).toEqual({ day: THURSDAY, minute: 900 });
    expect(startOfField("2026-12-10T15:07:30")).toEqual({ day: THURSDAY, minute: 907 });
    expect(fieldOfStart({ day: THURSDAY, minute: 900 })).toBe("2026-12-10T15:00");
    expect(fieldOfStart({ day: THURSDAY, minute: 5 })).toBe("2026-12-10T00:05");
    for (const typed of ["", "2026-12-10", "2026-12-10T24:00", "2026-12-10T15:60", "tomorrow at three"]) expect(startOfField(typed)).toBeNull();
  });

  it("a press starts at the quarter of an hour at or before it; a drag snaps to the nearest; neither leaves the day", () => {
    expect([startPressed(907), startPressed(914.9), startPressed(-20), startPressed(1439)]).toEqual([900, 900, 0, 1425]);
    expect([startAt(907), startAt(908), startAt(-20), startAt(1500)]).toEqual([900, 915, 0, 1425]);
  });

  it("a call and the break after it are drawn on in the next day where they run past midnight", () => {
    // 3:00 PM for 30 minutes, then a 15-minute break.
    expect(partsOf({ day: THURSDAY, minute: 900 }, 0, 30)).toEqual([{ day: THURSDAY, from: 900, to: 930 }]);
    expect(partsOf({ day: THURSDAY, minute: 900 }, 30, 45)).toEqual([{ day: THURSDAY, from: 930, to: 945 }]);
    // 11:45 PM for 30 minutes: a quarter of an hour on Thursday, a quarter on Friday. Its break is all on Friday.
    expect(partsOf({ day: THURSDAY, minute: 1425 }, 0, 30)).toEqual([
      { day: THURSDAY, from: 1425, to: 1440 },
      { day: FRIDAY, from: 0, to: 15 },
    ]);
    expect(partsOf({ day: THURSDAY, minute: 1425 }, 30, 45)).toEqual([{ day: FRIDAY, from: 15, to: 30 }]);
    // No break: nothing to draw.
    expect(partsOf({ day: THURSDAY, minute: 900 }, 30, 30)).toEqual([]);
  });

  it("a block touches what she is taken for, with its break; it may begin the minute a taken time ends", () => {
    // Taken on Thursday from 2:00 to 3:00 PM (a call and the break after it).
    const taken = [{ day: THURSDAY, from: 840, to: 900 }];
    expect(touchesTaken({ day: THURSDAY, minute: 900 }, 45, taken)).toBe(false);
    expect(touchesTaken({ day: THURSDAY, minute: 885 }, 45, taken)).toBe(true);
    // 1:15 PM for 30 minutes ends at 1:45; with a 15-minute break it ends at 2:00, where the taken time begins.
    expect(touchesTaken({ day: THURSDAY, minute: 795 }, 45, taken)).toBe(false);
    expect(touchesTaken({ day: THURSDAY, minute: 800 }, 45, taken)).toBe(true);
    // The same hours on another day touch nothing.
    expect(touchesTaken({ day: FRIDAY, minute: 885 }, 45, taken)).toBe(false);
  });

  it("a late block is held against the next day's early hours", () => {
    const taken = [{ day: FRIDAY, from: 0, to: 30 }];
    expect(touchesTaken({ day: THURSDAY, minute: 1425 }, 45, taken)).toBe(true);
    // Ends at midnight exactly: Friday is not touched.
    expect(touchesTaken({ day: THURSDAY, minute: 1395 }, 45, taken)).toBe(false);
    expect(touchesTaken({ day: THURSDAY, minute: 1425 }, 45, [{ day: FRIDAY, from: 30, to: 60 }])).toBe(false);
  });

  it("before and after, on the clock", () => {
    expect(isBefore({ day: THURSDAY, minute: 900 }, { day: THURSDAY, minute: 901 })).toBe(true);
    expect(isBefore({ day: THURSDAY, minute: 900 }, { day: THURSDAY, minute: 900 })).toBe(false);
    expect(isBefore({ day: THURSDAY, minute: 1439 }, { day: FRIDAY, minute: 0 })).toBe(true);
    expect(isBefore({ day: FRIDAY, minute: 0 }, { day: THURSDAY, minute: 1439 })).toBe(false);
  });
});
