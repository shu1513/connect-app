import { describe, expect, it } from "vitest";
import { bookedSoon, cardAllowedForPayAfter, fittingLengths, instantAnswerBy, instantStart, isAvailableNow, latestInstantStart, NOW, PAY_AFTER, payAfterEnd, perMinuteCents, placeFrom, startedHere, takenNow } from "./now-rules";
import { MAX_LENGTH_MINUTES } from "./rules";

const MINUTE = 60_000;
const now = new Date("2026-11-06T20:00:00Z");
const at = (minutes: number) => new Date(now.getTime() + minutes * MINUTE);

describe("isAvailableNow", () => {
  it("needs both a time that has not run out and a recent sign of life", () => {
    expect(isAvailableNow({ availableUntil: at(30), availableSeenAt: now }, now)).toBe(true);
    expect(isAvailableNow({ availableUntil: at(30), availableSeenAt: new Date(now.getTime() - (NOW.presenceSeconds + 1) * 1000) }, now)).toBe(false);
    expect(isAvailableNow({ availableUntil: now, availableSeenAt: now }, now)).toBe(false);
    expect(isAvailableNow({ availableUntil: at(30), availableSeenAt: null }, now)).toBe(false);
    expect(isAvailableNow({ availableUntil: null, availableSeenAt: now }, now)).toBe(false);
  });
});

describe("the place that starts a period", () => {
  it("is a browser tab or a phone, by the name it made up for itself", () => {
    expect(placeFrom("web", "3f2c1b7a-9d4e-4f6a-8b1c-2d3e4f5a6b7c")).toBe("web:3f2c1b7a-9d4e-4f6a-8b1c-2d3e4f5a6b7c");
    expect(placeFrom("app", "k3j9x0aa11")).toBe("app:k3j9x0aa11");
  });
  it("is none for anything that is not such a name", () => {
    for (const given of [undefined, null, "", "short", 12345678, "with space 123", "app:already-named", "x".repeat(65)]) expect(placeFrom("web", given)).toBeNull();
  });
  it("a period was started here only while it runs and its place is this one", () => {
    const running = { availableUntil: at(30), availableSeenAt: now, availablePlace: "app:phone-one" };
    expect(startedHere(running, "app:phone-one", now)).toBe(true);
    expect(startedHere(running, "app:phone-two", now)).toBe(false);
    expect(startedHere(running, "web:phone-one", now)).toBe(false);
    expect(startedHere(running, null, now)).toBe(false);
    // Lapsed: nobody's any more.
    expect(startedHere({ ...running, availableSeenAt: new Date(now.getTime() - (NOW.presenceSeconds + 1) * 1000) }, "app:phone-one", now)).toBe(false);
    // A row from before places existed is the website's, for a page that names no place.
    expect(startedHere({ availableUntil: at(30), availableSeenAt: now, availablePlace: null }, null, now)).toBe(true);
  });
});

describe("fittingLengths", () => {
  const lengths = [15, 30, 60];
  it("offers every length when nothing is coming up", () => {
    expect(fittingLengths({ lengths, breakMinutes: 5, busy: [], now })).toEqual([15, 30, 60]);
  });
  it("drops lengths that would run into something the host is taken for, counting the break and the latest start", () => {
    // Latest start is now + 2 minutes (her time to answer; the call starts at her yes, plans/151). A 30-minute call plus a 5-minute break ends at now + 37.
    const busy = [{ start: at(36), end: at(68) }];
    expect(fittingLengths({ lengths, breakMinutes: 5, busy, now })).toEqual([15]);
    expect(fittingLengths({ lengths, breakMinutes: 5, busy: [{ start: at(37), end: at(68) }], now })).toEqual([15, 30]);
  });
  it("offers nothing while the host is in something right now", () => {
    expect(fittingLengths({ lengths, breakMinutes: 5, busy: [{ start: at(-10), end: at(2) }], now })).toEqual([]);
  });
  it("has no end time to fit into: the longest length there is fits when nothing is coming up (plans/84)", () => {
    expect(fittingLengths({ lengths: [5, 360], breakMinutes: 60, busy: [], now })).toEqual([5, 360]);
  });
  it("short calls: with something in 9 minutes, a 5-minute call and its 1-minute break still fit and a 10-minute one does not", () => {
    // Latest start now + 2: a 5-minute call and its break end at +8, a 10-minute one at +13.
    expect(fittingLengths({ lengths: [5, 10, 15], breakMinutes: 1, busy: [{ start: at(8), end: at(40) }], now })).toEqual([5]);
    expect(fittingLengths({ lengths: [5, 10, 15], breakMinutes: 1, busy: [{ start: at(7), end: at(40) }], now })).toEqual([]);
  });
});

describe("instant deadlines", () => {
  it("are fixed offsets", () => {
    // A call now starts the moment she accepts, as a phone call does (plans/151): no minute after her yes.
    expect(latestInstantStart(now).getTime()).toBe(at(2).getTime());
    expect(instantAnswerBy(now).getTime()).toBe(at(2).getTime());
    expect(instantStart(now).getTime()).toBe(now.getTime());
    expect(NOW.startAfterSeconds).toBe(0);
    expect(NOW.acceptedNoticeMinutes).toBe(2);
  });
});

describe("a call now that is paid for afterwards (plans/85)", () => {
  const stretch = (from: number, to: number) => ({ start: at(from), end: at(to) });

  it("the longest call now is the longest call the app allows anywhere", () => {
    expect(PAY_AFTER.longestMinutes).toBe(MAX_LENGTH_MINUTES);
  });

  it("something that starts within 10 minutes counts as soon, and its start is given", () => {
    expect(bookedSoon([stretch(10, 40)], now)).toEqual(at(10));
    expect(bookedSoon([stretch(30, 60), stretch(4, 20)], now)).toEqual(at(4));
    expect(bookedSoon([stretch(10.5, 40)], now)).toBeNull();
    expect(bookedSoon([], now)).toBeNull();
  });
  it("something that is already running is not \"soon\": that is asked on its own", () => {
    expect(bookedSoon([stretch(-5, 20)], now)).toBeNull();
    expect(takenNow([stretch(-5, 20)], now)).toBe(true);
    expect(takenNow([stretch(0, 20)], now)).toBe(true);
    expect(takenNow([stretch(-30, 0)], now)).toBe(false);
    expect(takenNow([stretch(1, 20)], now)).toBe(false);
  });

  it("with nothing near, the minutes fit whole", () => {
    expect(payAfterEnd({ startsAt: at(1), from: at(1), minutes: 15, hostNextAt: null, customerNextAt: null })).toEqual({ endsAt: at(16), stoppedBy: null });
    expect(payAfterEnd({ startsAt: at(1), from: at(16), minutes: 60, hostNextAt: at(200), customerNextAt: at(78) })).toEqual({ endsAt: at(76), stoppedBy: null });
  });
  it("the call ends 2 minutes before the host's next thing", () => {
    // Asked at 1:40, started at 1:42, her booked call at 2:00. The first 15 minutes fit whole (until 1:57); the hour
    // that follows is cut at 1:58.
    expect(payAfterEnd({ startsAt: at(2), from: at(2), minutes: 15, hostNextAt: at(20), customerNextAt: null })).toEqual({ endsAt: at(17), stoppedBy: null });
    expect(payAfterEnd({ startsAt: at(2), from: at(17), minutes: 60, hostNextAt: at(20), customerNextAt: null })).toEqual({ endsAt: at(18), stoppedBy: "host_next" });
    expect(payAfterEnd({ startsAt: at(2), from: at(2), minutes: 15, hostNextAt: at(12), customerNextAt: null })).toEqual({ endsAt: at(10), stoppedBy: "host_next" });
  });
  it("and before the customer's own next thing, whichever comes first", () => {
    expect(payAfterEnd({ startsAt: at(2), from: at(17), minutes: 60, hostNextAt: at(70), customerNextAt: at(50) })).toEqual({ endsAt: at(48), stoppedBy: "customer_next" });
    expect(payAfterEnd({ startsAt: at(2), from: at(17), minutes: 60, hostNextAt: at(40), customerNextAt: at(50) })).toEqual({ endsAt: at(38), stoppedBy: "host_next" });
  });
  it("and never runs past 6 hours from its start", () => {
    expect(payAfterEnd({ startsAt: at(0), from: at(315), minutes: 60, hostNextAt: null, customerNextAt: null })).toEqual({ endsAt: at(360), stoppedBy: "longest" });
    expect(payAfterEnd({ startsAt: at(0), from: at(255), minutes: 60, hostNextAt: null, customerNextAt: null })).toEqual({ endsAt: at(315), stoppedBy: null });
  });

  it("the price by the minute, as it is shown beside the price for 15 minutes", () => {
    expect(perMinuteCents(2000)).toBe(133);
    expect(perMinuteCents(1500)).toBe(100);
    expect(perMinuteCents(100)).toBe(7);
  });

  it("only a credit or a debit card may pay afterwards: prepaid is refused, and so is a card whose kind is not known", () => {
    expect(cardAllowedForPayAfter("credit")).toBe(true);
    expect(cardAllowedForPayAfter("debit")).toBe(true);
    for (const funding of ["prepaid", "unknown", "", null, undefined, "something new"]) expect(cardAllowedForPayAfter(funding)).toBe(false);
  });
});
