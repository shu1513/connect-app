import { describe, expect, it } from "vitest";
import { allTimeHanded, asksByTime, dollars, hostedTotal, type HostedTotal } from "./calendar";
import { HOST_CALENDAR_WORDS, weekLine } from "./host-calendar-words";
import type { SentencePart } from "./sentence-parts";
import { unsettled } from "./earned";

const at = (iso: string) => new Date(iso);
const asked = (startsAt: string, endsAt: string) => ({ startsAt: at(startsAt), endsAt: at(endsAt) });
const part = (status: string, shareCents = 0, needsReview = false) => ({ status, shareCents, needsReview });
// An amount in US dollars as the totals carry it since plans/182, part 12: one sum, and none for nothing.
const usd = (cents: number) => (cents === 0 ? [] : [{ currency: "usd", cents }]);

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
    expect(hostedTotal([over(3774), over(1872), over(0), { hosting: false, finished: true }, coming(950)])).toEqual({ calls: 4, over: false, earned: usd(5646), scheduled: usd(950) });
    expect(hostedTotal([over(3774), over(1872)])).toEqual({ calls: 2, over: true, earned: usd(5646), scheduled: usd(0) });
  });
  it("never adds what a call she booked cost, whatever it carries", () => {
    expect(hostedTotal([over(3774), { hosting: false, finished: true, earned: { cents: 9999 }, scheduled: { cents: 9999 } }])).toEqual({ calls: 1, over: true, earned: usd(3774), scheduled: usd(0) });
  });
  it("keeps the money of a finished call that is not charged yet under what is still to come", () => {
    expect(hostedTotal([over(null, 950)])).toEqual({ calls: 1, over: true, earned: usd(0), scheduled: usd(950) });
    // A call with time added during it: one part charged, one still held.
    expect(hostedTotal([over(3800, 1900)])).toEqual({ calls: 1, over: true, earned: usd(3800), scheduled: usd(1900) });
  });
  // plans/182, part 12. Tom's price was in Australian dollars and is in US dollars now: his week holds calls in both.
  const inMoney = (currency: string, cents: number | null, scheduled = 0, finished = true) => ({ hosting: true, finished, ...(cents === null ? {} : { earned: { cents, currency } }), ...(scheduled > 0 ? { scheduled: { cents: scheduled, currency } } : {}) });
  it("never adds the cents of two moneys: each money is added up by itself, and the calls are counted once", () => {
    const toms = [inMoney("aud", 2500), over(5000), inMoney("aud", 1500), over(3000), inMoney("aud", null, 6000, false), coming(950)];
    expect(hostedTotal(toms, "usd")).toEqual({ calls: 6, over: false, earned: [{ currency: "usd", cents: 8000 }, { currency: "aud", cents: 4000 }], scheduled: [{ currency: "usd", cents: 950 }, { currency: "aud", cents: 6000 }] });
    // The money of his price today stands first; while it was Australian dollars, those did.
    expect(hostedTotal(toms, "aud")?.earned).toEqual([{ currency: "aud", cents: 4000 }, { currency: "usd", cents: 8000 }]);
    // With no money named for his price, US dollars stand first (the phone apps are sent none for a price in US dollars).
    expect(hostedTotal(toms)).toEqual(hostedTotal(toms, "usd"));
    expect(hostedTotal(toms, null)).toEqual(hostedTotal(toms, "usd"));
  });
  it("reads cents that name no money as US dollars, and gives a host with one other money one sum in it", () => {
    expect(hostedTotal([over(3774), { hosting: true, finished: true, earned: { cents: 1000, currency: "usd" } }])).toEqual({ calls: 2, over: true, earned: usd(4774), scheduled: [] });
    expect(hostedTotal([inMoney("aud", 2500), inMoney("aud", 1500)], "aud")).toEqual({ calls: 2, over: true, earned: [{ currency: "aud", cents: 4000 }], scheduled: [] });
  });
});

describe("all time, as the calendar is handed it (plans/182, part 12)", () => {
  it("is the one number it always was for a host with US dollars alone, and for someone who never earned", () => {
    expect(allTimeHanded([{ currency: "usd", cents: 124000 }])).toEqual({ allTimeCents: 124000 });
    expect(allTimeHanded([])).toEqual({ allTimeCents: 0 });
  });
  it("comes already written for a host who earned in another money too, and the number is her US dollars alone", () => {
    expect(allTimeHanded([{ currency: "usd", cents: 8000 }, { currency: "aud", cents: 4000 }])).toEqual({ allTimeCents: 8000, allTimeText: "$80.00 + A$40.00" });
    expect(allTimeHanded([{ currency: "aud", cents: 4000 }])).toEqual({ allTimeCents: 0, allTimeText: "A$40.00" });
  });
});

describe("the words of the line over the calendar", () => {
  const week = { days: 7, holdsToday: true };
  // The line as one text: its parts as they are drawn, the bold ones too, and " · " between the days and all time, as the two screens put it.
  const text = (parts: SentencePart[] | null) => (parts === null ? null : parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "")).join(""));
  const totalWords = (total: HostedTotal | null, view: { days: number; holdsToday: boolean }, allTime: number | string | null, cut = false) => weekLine(HOST_CALENDAR_WORDS, total, view, allTime, cut, "en");
  const said = (line: ReturnType<typeof totalWords>) => (line === null ? null : [text(line.days), text(line.allTime)].filter(Boolean).join(" · "));
  it("are the four cases the founder saw", () => {
    expect(said(totalWords({ calls: 2, over: true, earned: usd(4000), scheduled: usd(0) }, week, 124000))).toBe("This week: 2 calls hosted, $40.00 earned · All time: $1,240.00 earned");
    expect(said(totalWords({ calls: 2, over: false, earned: usd(0), scheduled: usd(1000) }, week, 124000))).toBe("This week: 2 calls, $10.00 scheduled · All time: $1,240.00 earned");
    expect(said(totalWords({ calls: 4, over: false, earned: usd(4000), scheduled: usd(1000) }, week, 124000))).toBe("This week: 4 calls, $40.00 earned, $10.00 scheduled · All time: $1,240.00 earned");
    expect(said(totalWords({ calls: 2, over: false, earned: usd(0), scheduled: usd(0) }, week, 124000))).toBe("This week: 2 calls · All time: $1,240.00 earned");
  });
  it("never say an amount that is nothing", () => {
    expect(said(totalWords({ calls: 1, over: true, earned: usd(0), scheduled: usd(0) }, week, 0))).toBe("This week: 1 call hosted");
    expect(said(totalWords({ calls: 1, over: false, earned: usd(0), scheduled: usd(950) }, week, 0))).toBe("This week: 1 call, $9.50 scheduled");
    // In whatever the line can say: every sum that could be nothing, with every count and every view.
    for (const earnedCents of [0, 4000]) for (const scheduledCents of [0, 950]) for (const over of [true, false]) for (const view of [week, { days: 7, holdsToday: false }, { days: 3, holdsToday: true }]) for (const allTime of [0, 124000]) {
      expect(said(totalWords({ calls: 2, over, earned: usd(earnedCents), scheduled: usd(scheduledCents) }, view, allTime)) ?? "").not.toContain("$0.00");
    }
  });
  it("say hosted only when every call is over and nothing is still to come", () => {
    expect(said(totalWords({ calls: 2, over: true, earned: usd(0), scheduled: usd(950) }, week, 0))).toBe("This week: 2 calls, $9.50 scheduled");
    expect(said(totalWords({ calls: 2, over: false, earned: usd(4000), scheduled: usd(0) }, week, 0))).toBe("This week: 2 calls, $40.00 earned");
    expect(said(totalWords({ calls: 2, over: true, earned: usd(4000), scheduled: usd(0) }, week, 0))).toBe("This week: 2 calls hosted, $40.00 earned");
  });
  it("name the days in view: this week, another week, or three days", () => {
    const total = { calls: 1, over: true, earned: usd(4000), scheduled: usd(0) };
    expect(said(totalWords(total, { days: 7, holdsToday: true }, 0))).toBe("This week: 1 call hosted, $40.00 earned");
    expect(said(totalWords(total, { days: 7, holdsToday: false }, 0))).toBe("These 7 days: 1 call hosted, $40.00 earned");
    expect(said(totalWords(total, { days: 3, holdsToday: true }, 0))).toBe("These 3 days: 1 call hosted, $40.00 earned");
    expect(said(totalWords(total, { days: 3, holdsToday: false }, 0))).toBe("These 3 days: 1 call hosted, $40.00 earned");
  });
  it("say the all-time total alone when no call of hers is in view, and nothing at all when she never earned", () => {
    expect(said(totalWords(null, week, 124000))).toBe("All time: $1,240.00 earned");
    expect(totalWords(null, week, 0)).toBeNull();
  });
  it("draw the amounts in bold, and nothing else", () => {
    const line = totalWords({ calls: 4, over: false, earned: usd(4000), scheduled: usd(1000) }, week, 124000);
    expect(line?.days).toEqual(["This week: 4 calls, ", { bold: "$40.00" }, " earned, ", { bold: "$10.00" }, " scheduled"]);
    expect(line?.allTime).toEqual(["All time: ", { bold: "$1,240.00" }, " earned"]);
  });
  it("say that the sums are of the calls shown when not every call could be loaded: after the days, never after all time", () => {
    expect(said(totalWords({ calls: 2, over: false, earned: usd(0), scheduled: usd(1000) }, week, 124000, true))).toBe("This week: 2 calls, $10.00 scheduled from the calls shown · All time: $1,240.00 earned");
    expect(said(totalWords({ calls: 1, over: true, earned: usd(0), scheduled: usd(0) }, week, 0, true))).toBe("This week: 1 call hosted from the calls shown");
    expect(said(totalWords(null, week, 124000, true))).toBe("All time: $1,240.00 earned");
  });
  // plans/182, part 12: the same sentences; only the amount in them is written from a list.
  const tom = { calls: 3, over: false, earned: [{ currency: "usd", cents: 8000 }, { currency: "aud", cents: 4000 }], scheduled: [{ currency: "usd", cents: 8000 }] };
  it("say both moneys in the place of the one amount for a host who has calls in two, his money of today first", () => {
    expect(said(totalWords(tom, week, "$80.00 + A$40.00"))).toBe("This week: 3 calls, $80.00 + A$40.00 earned, $80.00 scheduled · All time: $80.00 + A$40.00 earned");
    expect(said(totalWords({ ...tom, over: true, scheduled: [] }, week, null))).toBe("This week: 3 calls hosted, $80.00 + A$40.00 earned");
    expect(said(totalWords({ ...tom, earned: [], scheduled: [{ currency: "usd", cents: 950 }, { currency: "aud", cents: 6000 }] }, week, 0, true))).toBe("This week: 3 calls, $9.50 + A$60.00 scheduled from the calls shown");
    // One whole amount in bold, as the one amount was.
    expect(totalWords(tom, week, "$80.00 + A$40.00")?.days).toEqual(["This week: 3 calls, ", { bold: "$80.00 + A$40.00" }, " earned, ", { bold: "$80.00" }, " scheduled"]);
    expect(totalWords(tom, week, "$80.00 + A$40.00")?.allTime).toEqual(["All time: ", { bold: "$80.00 + A$40.00" }, " earned"]);
  });
  it("say a host's one other money with its mark, and never a sum that is nothing", () => {
    expect(said(totalWords({ calls: 1, over: true, earned: [{ currency: "aud", cents: 4000 }], scheduled: [] }, week, "A$40.00"))).toBe("This week: 1 call hosted, A$40.00 earned · All time: A$40.00 earned");
    expect(said(totalWords({ calls: 1, over: true, earned: [{ currency: "aud", cents: 0 }], scheduled: [] }, week, ""))).toBe("This week: 1 call hosted");
    expect(totalWords(null, week, "")).toBeNull();
    expect(totalWords(null, week, null)).toBeNull();
  });
  it("say the same for a host with US dollars alone whether all time comes as her cents or already written", () => {
    const total = { calls: 2, over: true, earned: usd(4000), scheduled: usd(0) };
    expect(said(totalWords(total, week, "$1,240.00"))).toBe(said(totalWords(total, week, 124000)));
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
