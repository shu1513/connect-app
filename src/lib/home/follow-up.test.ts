import { describe, expect, it } from "vitest";
import { FOLLOW_UP, FOLLOW_UP_WORDS, followUpDue } from "./follow-up";

const HOUR = 3_600_000;
const now = new Date("2026-12-23T18:00:00.000Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

describe('the row "Follow up"', () => {
  it("a first call is due from 24 hours after its end, for less than 7 days", () => {
    expect(followUpDue(ago(24 * HOUR - 1000), now)).toBe(false);
    expect(followUpDue(ago(24 * HOUR), now)).toBe(true);
    expect(followUpDue(ago(3 * 24 * HOUR), now)).toBe(true);
    expect(followUpDue(ago(7 * 24 * HOUR - 1000), now)).toBe(true);
    expect(followUpDue(ago(7 * 24 * HOUR), now)).toBe(false);
    // A call that has not ended yet.
    expect(followUpDue(new Date(now.getTime() + HOUR), now)).toBe(false);
  });

  it("the numbers are the ones the founder was told", () => {
    expect(FOLLOW_UP).toEqual({ afterHours: 24, days: 7, shown: 3 });
  });

  it('is called "Follow up", and never tells her what to write', () => {
    expect(FOLLOW_UP_WORDS.title).toBe("Follow up");
    expect(FOLLOW_UP_WORDS.button).toBe("Message");
    expect(FOLLOW_UP_WORDS.message("Sam Rivera")).toBe("Message Sam Rivera");
    expect(FOLLOW_UP_WORDS.hide("Sam Rivera")).toBe("Take Sam Rivera off this list");
    expect(JSON.stringify([FOLLOW_UP_WORDS.title, FOLLOW_UP_WORDS.button, FOLLOW_UP_WORDS.first("2026-12-21", "2026-12-23")]).toLowerCase()).not.toContain("thank");
  });

  it('says the day of the call, held together, with the year for another year', () => {
    expect(FOLLOW_UP_WORDS.first("2026-12-21", "2026-12-23")).toBe("First call Dec\u00a021");
    expect(FOLLOW_UP_WORDS.first("2026-12-30", "2027-01-02")).toBe("First call Dec\u00a030,\u00a02026");
  });
});
