import { describe, expect, it } from "vitest";
import { asksByTime, dollars, hostedTotal, totalWords } from "./calendar";
import { unsettled } from "./earned";

const at = (iso: string) => new Date(iso);
const asked = (startsAt: string, endsAt: string) => ({ startsAt: at(startsAt), endsAt: at(endsAt) });
const part = (status: string, shareCents = 0, needsReview = false) => ({ status, shareCents, needsReview });

describe("requests on the calendar", () => {
  const around = { from: at("2026-11-10T00:00:00Z"), to: at("2026-11-28T00:00:00Z") };
  it("are one for each time asked for, with how many asked, the soonest first", () => {
    const asks = asksByTime(
      [asked("2026-11-20T20:00:00Z", "2026-11-20T20:15:00Z"), asked("2026-11-19T18:00:00Z", "2026-11-19T18:30:00Z"), asked("2026-11-20T20:00:00Z", "2026-11-20T20:30:00Z"), asked("2026-11-20T20:00:00Z", "2026-11-20T20:05:00Z")],
      around,
    );
    expect(asks).toEqual([
      { startsAt: "2026-11-19T18:00:00.000Z", endsAt: "2026-11-19T18:30:00.000Z", count: 1 },
      // Three people asked for the same start; the block is as long as the longest of their calls.
      { startsAt: "2026-11-20T20:00:00.000Z", endsAt: "2026-11-20T20:30:00.000Z", count: 3 },
    ]);
  });
  it("leave out a time that does not touch the days the calendar was loaded for", () => {
    expect(asksByTime([asked("2026-12-05T20:00:00Z", "2026-12-05T20:30:00Z"), asked("2026-11-01T20:00:00Z", "2026-11-01T20:30:00Z")], around)).toEqual([]);
    expect(asksByTime([], around)).toEqual([]);
  });
  it("carry nothing but the times and the number", () => {
    const [one] = asksByTime([{ ...asked("2026-11-20T20:00:00Z", "2026-11-20T20:15:00Z"), note: "private words", customerId: "someone" } as { startsAt: Date; endsAt: Date }], around);
    expect(Object.keys(one).sort()).toEqual(["count", "endsAt", "startsAt"]);
  });
});

describe("the total over the calendar", () => {
  const over = (cents: number | null, scheduled = 0) => ({ hosting: true, finished: true, ...(cents === null ? {} : { earned: { cents } }), ...(scheduled > 0 ? { scheduled: { cents: scheduled } } : {}) });
  const coming = (scheduled = 0) => ({ hosting: true, finished: false, ...(scheduled > 0 ? { scheduled: { cents: scheduled } } : {}) });
  it("is nothing to say when she hosts none of the calls", () => {
    expect(hostedTotal([])).toBeNull();
    expect(hostedTotal([{ hosting: false, finished: true, earned: { cents: 500 } }, { hosting: false, finished: false, scheduled: { cents: 900 } }])).toBeNull();
  });
  it("counts every call she hosts, over or not, and adds what they earned and what is still to come", () => {
    expect(hostedTotal([over(3774), over(1872), over(0), { hosting: false, finished: true }, coming(950)])).toEqual({ calls: 4, over: false, earnedCents: 5646, scheduledCents: 950 });
    expect(hostedTotal([over(3774), over(1872)])).toEqual({ calls: 2, over: true, earnedCents: 5646, scheduledCents: 0 });
  });
  it("never adds what a call she booked cost, whatever it carries", () => {
    expect(hostedTotal([over(3774), { hosting: false, finished: true, earned: { cents: 9999 }, scheduled: { cents: 9999 } }])).toEqual({ calls: 1, over: true, earnedCents: 3774, scheduledCents: 0 });
  });
  it("keeps the money of a finished call that is not charged yet under what is still to come", () => {
    expect(hostedTotal([over(null, 950)])).toEqual({ calls: 1, over: true, earnedCents: 0, scheduledCents: 950 });
    // A call with time added during it: one part charged, one still held.
    expect(hostedTotal([over(3800, 1900)])).toEqual({ calls: 1, over: true, earnedCents: 3800, scheduledCents: 1900 });
  });
});

describe("the words of the line over the calendar", () => {
  const week = { days: 7, holdsToday: true };
  const said = (line: ReturnType<typeof totalWords>) =>
    line === null ? null : [line.days ? `${line.days.lead}: ${[line.days.calls, line.days.earned && `${line.days.earned} earned`, line.days.scheduled && `${line.days.scheduled} scheduled`].filter(Boolean).join(", ")}` : null, line.allTime && `All time: ${line.allTime} earned`].filter(Boolean).join(" · ");
  it("are the four cases the founder saw", () => {
    expect(said(totalWords({ calls: 2, over: true, earnedCents: 4000, scheduledCents: 0 }, week, 124000))).toBe("This week: 2 calls hosted, $40.00 earned · All time: $1,240.00 earned");
    expect(said(totalWords({ calls: 2, over: false, earnedCents: 0, scheduledCents: 1000 }, week, 124000))).toBe("This week: 2 calls, $10.00 scheduled · All time: $1,240.00 earned");
    expect(said(totalWords({ calls: 4, over: false, earnedCents: 4000, scheduledCents: 1000 }, week, 124000))).toBe("This week: 4 calls, $40.00 earned, $10.00 scheduled · All time: $1,240.00 earned");
    expect(said(totalWords({ calls: 2, over: false, earnedCents: 0, scheduledCents: 0 }, week, 124000))).toBe("This week: 2 calls · All time: $1,240.00 earned");
  });
  it("never say an amount that is nothing", () => {
    expect(said(totalWords({ calls: 1, over: true, earnedCents: 0, scheduledCents: 0 }, week, 0))).toBe("This week: 1 call hosted");
    expect(said(totalWords({ calls: 1, over: false, earnedCents: 0, scheduledCents: 950 }, week, 0))).toBe("This week: 1 call, $9.50 scheduled");
  });
  it("say hosted only when every call is over and nothing is still to come", () => {
    expect(totalWords({ calls: 2, over: true, earnedCents: 0, scheduledCents: 950 }, week, 0)?.days?.calls).toBe("2 calls");
    expect(totalWords({ calls: 2, over: false, earnedCents: 4000, scheduledCents: 0 }, week, 0)?.days?.calls).toBe("2 calls");
    expect(totalWords({ calls: 2, over: true, earnedCents: 4000, scheduledCents: 0 }, week, 0)?.days?.calls).toBe("2 calls hosted");
  });
  it("name the days in view: this week, another week, or three days", () => {
    const total = { calls: 1, over: true, earnedCents: 4000, scheduledCents: 0 };
    expect(totalWords(total, { days: 7, holdsToday: true }, 0)?.days?.lead).toBe("This week");
    expect(totalWords(total, { days: 7, holdsToday: false }, 0)?.days?.lead).toBe("These 7 days");
    expect(totalWords(total, { days: 3, holdsToday: true }, 0)?.days?.lead).toBe("These 3 days");
    expect(totalWords(total, { days: 3, holdsToday: false }, 0)?.days?.lead).toBe("These 3 days");
  });
  it("say the all-time total alone when no call of hers is in view, and nothing at all when she never earned", () => {
    expect(said(totalWords(null, week, 124000))).toBe("All time: $1,240.00 earned");
    expect(totalWords(null, week, 0)).toBeNull();
  });
});

describe("money in the browser", () => {
  it("is written as everywhere else on the site", () => {
    expect(dollars(0)).toBe("$0.00");
    expect(dollars(5)).toBe("$0.05");
    expect(dollars(1333)).toBe("$13.33");
    expect(dollars(21240)).toBe("$212.40");
    expect(dollars(-250)).toBe("-$2.50");
  });
});

describe("money that is not settled yet", () => {
  it("is a part that is held, not paid, or waiting for a decision", () => {
    expect(unsettled([part("held")])).toBe(true);
    expect(unsettled([part("awaiting_payment")])).toBe(true);
    expect(unsettled([part("closed_uncharged", 0, true)])).toBe(true);
  });
  it("is not a call that is free, charged, or closed without a charge", () => {
    expect(unsettled([])).toBe(false);
    expect(unsettled([part("charged", 3800), part("closed_uncharged")])).toBe(false);
  });
});
