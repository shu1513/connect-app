import { describe, expect, it } from "vitest";
import { latestWeeklyMoment, weekIsOver, weeklyZone, WEEKLY_FALLBACK_ZONE, WEEKLY_START_DAY } from "./weekly-moment";

const START = "2026-01-06";
const at = (iso: string) => new Date(iso);
const latest = (zone: string | null, iso: string, start: string | null = START) => latestWeeklyMoment(zone, at(iso), start);

describe("a host's weekly moment: Tuesday 4:00 AM on her own clock", () => {
  it("is not switched on: no start day is set, so there is no weekly moment at all", () => {
    expect(WEEKLY_START_DAY).toBeNull();
    expect(latestWeeklyMoment("America/Los_Angeles", at("2027-01-14T12:00:00Z"))).toBeNull();
    expect(latest("America/Los_Angeles", "2027-01-14T12:00:00Z", null)).toBeNull();
    expect(latest("America/Los_Angeles", "2027-01-14T12:00:00Z", "soon")).toBeNull();
  });

  // Tuesday 12 January 2027, 4:00 AM, in each zone, as world time.
  const places: Array<[string, string]> = [
    ["America/Los_Angeles", "2027-01-12T12:00:00Z"],
    ["America/New_York", "2027-01-12T09:00:00Z"],
    ["Europe/London", "2027-01-12T04:00:00Z"],
    ["Asia/Tokyo", "2027-01-11T19:00:00Z"],
    ["Pacific/Auckland", "2027-01-11T15:00:00Z"],
  ];
  for (const [zone, moment] of places) {
    it(`just before, at and just after 4:00 AM in ${zone}`, () => {
      const t = at(moment).getTime();
      expect(latestWeeklyMoment(zone, new Date(t - 1), START)).toEqual({ at: new Date(t - 7 * 24 * 3_600_000), weekOf: "2027-01-05" });
      expect(latestWeeklyMoment(zone, new Date(t), START)).toEqual({ at: new Date(t), weekOf: "2027-01-12" });
      expect(latestWeeklyMoment(zone, new Date(t + 1), START)).toEqual({ at: new Date(t), weekOf: "2027-01-12" });
    });
  }

  it("stays the same Tuesday all week, until the next Tuesday 4:00 AM", () => {
    // Wednesday, Saturday, Monday night, and Tuesday 3:59 AM in Los Angeles.
    for (const now of ["2027-01-13T20:00:00Z", "2027-01-16T08:00:00Z", "2027-01-19T07:00:00Z", "2027-01-19T11:59:59Z"]) expect(latest("America/Los_Angeles", now)?.weekOf).toBe("2027-01-12");
    expect(latest("America/Los_Angeles", "2027-01-19T12:00:00Z")?.weekOf).toBe("2027-01-19");
  });

  it("a helper that is back on Wednesday, or after two missed Tuesdays, finds the latest Tuesday only", () => {
    expect(latest("America/New_York", "2027-01-13T15:00:00Z")).toEqual({ at: at("2027-01-12T09:00:00Z"), weekOf: "2027-01-12" });
    expect(latest("America/New_York", "2027-01-21T15:00:00Z")).toEqual({ at: at("2027-01-19T09:00:00Z"), weekOf: "2027-01-19" });
  });

  it("4:00 AM stays 4:00 AM when the clocks change", () => {
    // Los Angeles: the clocks go forward on Sunday 14 March 2027 and back on Sunday 7 November 2027.
    expect(latest("America/Los_Angeles", "2027-03-10T00:00:00Z")?.at).toEqual(at("2027-03-09T12:00:00Z"));
    expect(latest("America/Los_Angeles", "2027-03-17T00:00:00Z")?.at).toEqual(at("2027-03-16T11:00:00Z"));
    expect(latest("America/Los_Angeles", "2027-11-03T00:00:00Z")?.at).toEqual(at("2027-11-02T11:00:00Z"));
    expect(latest("America/Los_Angeles", "2027-11-10T00:00:00Z")?.at).toEqual(at("2027-11-09T12:00:00Z"));
    // London: forward on Sunday 28 March 2027, back on Sunday 31 October 2027.
    expect(latest("Europe/London", "2027-03-24T00:00:00Z")?.at).toEqual(at("2027-03-23T04:00:00Z"));
    expect(latest("Europe/London", "2027-03-31T00:00:00Z")?.at).toEqual(at("2027-03-30T03:00:00Z"));
    expect(latest("Europe/London", "2027-11-03T00:00:00Z")?.at).toEqual(at("2027-11-02T04:00:00Z"));
    // Auckland, on the other side of the year: back on Sunday 4 April 2027, forward on Sunday 26 September 2027.
    expect(latest("Pacific/Auckland", "2027-03-31T00:00:00Z")?.at).toEqual(at("2027-03-29T15:00:00Z"));
    expect(latest("Pacific/Auckland", "2027-04-07T00:00:00Z")?.at).toEqual(at("2027-04-05T16:00:00Z"));
    expect(latest("Pacific/Auckland", "2027-09-29T00:00:00Z")?.at).toEqual(at("2027-09-27T15:00:00Z"));
  });

  it("no zone saved, an empty one, or one this machine does not know: New York time", () => {
    expect(WEEKLY_FALLBACK_ZONE).toBe("America/New_York");
    for (const zone of [null, undefined, "", "Mars/Olympus_Mons", "not a zone"]) {
      expect(weeklyZone(zone)).toBe("America/New_York");
      expect(latestWeeklyMoment(zone, at("2027-01-12T09:00:00Z"), START)).toEqual({ at: at("2027-01-12T09:00:00Z"), weekOf: "2027-01-12" });
      expect(latestWeeklyMoment(zone, at("2027-01-12T08:59:59Z"), START)?.weekOf).toBe("2027-01-05");
    }
    expect(weeklyZone("Asia/Tokyo")).toBe("Asia/Tokyo");
  });

  it("a changed zone after a send: the same Tuesday is the same week", () => {
    // Paid in Los Angeles for Tuesday 12 January. On Wednesday she moves her account to Tokyo, then to Auckland.
    const wednesday = "2027-01-13T20:00:00Z";
    expect(latest("America/Los_Angeles", wednesday)?.weekOf).toBe("2027-01-12");
    expect(latest("Asia/Tokyo", wednesday)?.weekOf).toBe("2027-01-12");
    expect(latest("Pacific/Auckland", wednesday)?.weekOf).toBe("2027-01-12");
    // Paid in Tokyo for Tuesday 12 January (Monday evening in world time). Moved to Los Angeles an hour later: there
    // it is still Monday, and her latest Tuesday is the one before. (The send itself looks for a payment for a
    // later week too, so she is not paid twice: src/lib/payments/uncollected.ts.)
    expect(latest("Asia/Tokyo", "2027-01-11T20:00:00Z")?.weekOf).toBe("2027-01-12");
    expect(latest("America/Los_Angeles", "2027-01-11T20:00:00Z")?.weekOf).toBe("2027-01-05");
  });

  it("no weekly moment for a Tuesday before the start day", () => {
    // The rule starts on Tuesday 12 January 2027.
    expect(latest("America/New_York", "2027-01-11T12:00:00Z", "2027-01-12")).toBeNull();
    expect(latest("America/New_York", "2027-01-12T08:59:59Z", "2027-01-12")).toBeNull();
    expect(latest("America/New_York", "2027-01-12T09:00:00Z", "2027-01-12")?.weekOf).toBe("2027-01-12");
    // A start day in the middle of a week: the Tuesday before it has none, the Tuesday after it is the first.
    expect(latest("America/New_York", "2027-01-15T12:00:00Z", "2027-01-14")).toBeNull();
    expect(latest("America/New_York", "2027-01-19T09:00:00Z", "2027-01-14")?.weekOf).toBe("2027-01-19");
  });

  it("a week is over when her next Tuesday 4:00 AM has come", () => {
    expect(weekIsOver("2027-01-12", "America/Los_Angeles", at("2027-01-19T11:59:59Z"))).toBe(false);
    expect(weekIsOver("2027-01-12", "America/Los_Angeles", at("2027-01-19T12:00:00Z"))).toBe(true);
    expect(weekIsOver("2027-01-12", "Asia/Tokyo", at("2027-01-18T18:59:59Z"))).toBe(false);
    expect(weekIsOver("2027-01-12", "Asia/Tokyo", at("2027-01-18T19:00:00Z"))).toBe(true);
    expect(weekIsOver("2027-01-12", null, at("2027-01-19T09:00:00Z"))).toBe(true);
    // A week that cannot be read is over: nothing is sent for it.
    expect(weekIsOver("", "America/Los_Angeles", at("2027-01-13T00:00:00Z"))).toBe(true);
  });
});
