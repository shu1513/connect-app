import { describe, expect, it } from "vitest";
import { comingPauses, pausesSooner, type WalkMember } from "./coming-pauses";

/**
 * Maya is open every Friday from 3:00 PM to 5:00 PM in Los Angeles: 8 hours in four weeks
 * (plans/191-members-when-dates-are-taken-off.md). Mia has 6 hours a month, a member since October, and her month
 * ends on January 20, 2027. Sam has 2 hours, a member since December, and his month ends on January 10.
 */
const weekly = [{ weekday: 5, startMinute: 15 * 60, endMinute: 17 * 60 }];
const timeZone = "America/Los_Angeles";
const mia: WalkMember = { id: "mia", since: new Date("2026-10-01T20:00:00Z"), minutes: 360, nextStart: new Date("2027-01-20T20:00:00Z"), givesWay: false };
const sam: WalkMember = { id: "sam", since: new Date("2026-12-10T20:00:00Z"), minutes: 120, nextStart: new Date("2027-01-10T20:00:00Z"), givesWay: false };
const off = (...days: string[]) => days.map((day) => ({ day, hours: [] }));
const walk = (own: Array<{ day: string; hours: Array<{ startMinute: number; endMinute: number }> }>, members: WalkMember[] = [mia, sam]) => comingPauses({ weekly, own, timeZone, members });

describe("who would be paused, as her calendar stands", () => {
  it("is nobody while no date has hours of its own", () => {
    expect(walk([])).toEqual({ pauses: [], short: [] });
  });

  it("is the newest member whose month no longer holds everyone, with what is missing and between which dates", () => {
    // Friday, January 15 off: Sam's month (January 10 to February 9) holds 6 hours. Mia's (from January 20) is not touched.
    expect(walk(off("2027-01-15"))).toEqual({ pauses: [{ id: "sam", at: sam.nextStart, first: "2027-01-10", last: "2027-02-09", missing: 120 }], short: [{ id: "sam", at: sam.nextStart }] });
  });

  it("is nobody once she has added the missing hours on another date of that month", () => {
    const own = [...off("2027-01-15"), { day: "2027-01-20", hours: [{ startMinute: 600, endMinute: 720 }] }];
    expect(walk(own).pauses).toEqual([]);
  });

  it("leaves the months before a holiday alone, and names the month it falls in", () => {
    // Three Fridays off in July. Sam's month from July 10 holds 2 hours: Mia's 6 do not fit, his 2 do. Mia's month
    // from July 20 holds 4 hours (August 6 and 13): she would be paused then, and 4 hours are missing for both.
    const found = walk(off("2027-07-16", "2027-07-23", "2027-07-30"));
    expect(found.pauses).toEqual([{ id: "mia", at: new Date("2027-07-20T20:00:00Z"), first: "2027-07-20", last: "2027-08-19", missing: 240 }]);
    // (Mia's month from June 20 has July 16 in it: it is the first of hers that does not hold everyone, though she keeps her place in it.)
    expect(found.short).toEqual([{ id: "mia", at: new Date("2027-06-20T20:00:00Z") }, { id: "sam", at: new Date("2027-07-10T20:00:00Z") }]);
  });

  it("lets the member she chose give way first, from that moment, at every member's month", () => {
    // January 22 and February 19 off: both months hold 6 hours (Mia's has five Fridays). By itself Sam, the newer, is paused on January 10.
    const own = off("2027-01-22", "2027-02-19");
    expect(walk(own).pauses.map((pause) => [pause.id, pause.first])).toEqual([["sam", "2027-01-10"]]);
    expect(walk(own).short.map((one) => one.id)).toEqual(["mia", "sam"]);
    // She keeps Sam and chooses Mia: Sam's month starts on January 10 with Mia behind him, and Mia is paused on the 20th.
    const chosen = walk(own, [{ ...mia, givesWay: true }, sam]);
    expect(chosen.pauses).toEqual([{ id: "mia", at: mia.nextStart, first: "2027-01-20", last: "2027-02-19", missing: 120 }]);
  });

  it("uses her choice up at a renewal that goes through, as a real renewal does", () => {
    // She had chosen Mia to give way for the month from January 20, and then put those hours back. Now she takes
    // February 12 off. Mia's month from January 20 holds 8 hours and renews: her choice is used up. Sam's month from
    // February 10 holds 6 hours, and Mia stands before him again: Sam would be paused, and she is asked.
    const found = walk(off("2027-02-12"), [{ ...mia, givesWay: true, giveWayFrom: mia.nextStart }, sam]);
    expect(found.pauses.map((pause) => [pause.id, pause.first, pause.missing])).toEqual([["sam", "2027-02-10", 120]]);
  });

  it("names the hours that keep a member whoever else keeps theirs", () => {
    // An hour every Friday: 4 hours in four weeks, for Mia's 2 and Sam's 2. Three Fridays off: each month holds one
    // hour, and both would be paused. One more hour would go to Mia, who stands first: Sam needs all 3, like Mia.
    const hour = [{ weekday: 5, startMinute: 15 * 60, endMinute: 16 * 60 }];
    const two = [{ ...mia, minutes: 120, nextStart: new Date("2027-01-10T20:00:00Z") }, { ...sam, nextStart: new Date("2027-01-11T20:00:00Z") }];
    const found = comingPauses({ weekly: hour, own: off("2027-01-15", "2027-01-22", "2027-01-29"), timeZone, members: two });
    expect(found.pauses.map((pause) => [pause.id, pause.missing])).toEqual([["mia", 180], ["sam", 180]]);
  });

  it("pauses everyone whose month she took off entirely", () => {
    const every = off("2027-01-15", "2027-01-22", "2027-01-29", "2027-02-05", "2027-02-12", "2027-02-19");
    expect(walk(every).pauses.map((pause) => pause.id)).toEqual(["sam", "mia"]);
  });

  it("names no hours to add when her usual week itself is too short for her members", () => {
    // A third member of 2 hours: 10 hours are promised and her week carries 8. A date taken off cannot be made up for by single dates.
    const leo: WalkMember = { id: "leo", since: new Date("2026-12-20T20:00:00Z"), minutes: 120, nextStart: new Date("2027-01-12T20:00:00Z"), givesWay: false };
    const found = walk(off("2027-01-15"), [mia, sam, leo]);
    expect(found.pauses.find((pause) => pause.id === "sam")?.missing).toBe(0);
  });
});

describe("whether she is asked", () => {
  const none = walk([]);
  const sams = walk(off("2027-01-15"));
  it("is yes when someone new would be paused", () => {
    expect(pausesSooner(none, sams)).toBe(true);
  });
  it("is no when nothing changes for anybody, or someone is paused later or not at all", () => {
    expect(pausesSooner(sams, sams)).toBe(false);
    expect(pausesSooner(sams, none)).toBe(false);
  });
  it("is yes when someone would be paused earlier than before", () => {
    const july = walk(off("2027-07-16", "2027-07-23", "2027-07-30"));
    const sooner = walk(off("2027-07-16", "2027-07-23", "2027-07-30", "2027-01-22", "2027-01-29", "2027-02-05", "2027-02-12"));
    expect(sooner.pauses.find((pause) => pause.id === "mia")?.first).toBe("2027-01-20");
    expect(pausesSooner(july, sooner)).toBe(true);
  });
});
