import { describe, expect, it, vi } from "vitest";

// Nothing is read from the database here: the file `whenFor` lives in opens it.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { whenFor } from "@/lib/booking/emails";
import { whenSaid } from "@/lib/disputes/when-said";
import { shownWaiting, translated } from "@/lib/home/translated";
import { hourReminderSubject } from "@/lib/notifications/reminder-rules";
import { waitMessage } from "@/lib/waits/rules";
import { dayWritten, momentInSentence, momentWritten } from "./moment-written";

/** A spread of moments: a winter and a summer day, just after midnight, noon, the last minute of a year, a leap day, a day the clocks change. */
const MOMENTS = ["2026-12-01T07:15:00Z", "2026-07-04T16:00:00Z", "2026-12-12T05:05:00Z", "2026-03-08T07:30:00Z", "2026-11-01T06:00:00Z", "2026-12-31T23:59:00Z", "2027-01-01T00:00:00Z", "2028-02-29T12:00:00Z", "2026-06-15T19:45:00Z"].map((at) => new Date(at));
/** A spread of zones: both sides of the date line, half and quarter hours, the far south, and none saved (New York). */
const ZONES = ["America/New_York", "America/Los_Angeles", "America/Sao_Paulo", "Europe/London", "Europe/Berlin", "Asia/Kolkata", "Asia/Kathmandu", "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland", "Pacific/Honolulu", "UTC", null];

describe("a moment written for the receiver, in English", () => {
  it("is `whenFor` to the letter, for every moment and zone, when no form is named", () => {
    let compared = 0;
    for (const timeZone of ZONES) {
      for (const moment of MOMENTS) {
        expect(momentWritten({ timeZone }, "en", moment), `${timeZone} ${moment.toISOString()}`).toBe(whenFor({ timeZone }, moment));
        expect(momentWritten({ timeZone }, "en", moment, {})).toBe(whenFor({ timeZone }, moment));
        expect(momentWritten({ timeZone }, "en", moment, { day: "long", weekday: true, year: false, time: true, zone: true })).toBe(whenFor({ timeZone }, moment));
        compared++;
      }
    }
    expect(compared).toBe(ZONES.length * MOMENTS.length);
    expect(momentWritten({ timeZone: "America/New_York" }, "en", MOMENTS[0])).toBe("Tuesday, December 1 at 2:15 AM EST");
    expect(momentWritten({ timeZone: null }, "en", MOMENTS[0])).toBe("Tuesday, December 1 at 2:15 AM EST");
    expect(momentWritten({ timeZone: "America/Los_Angeles" }, "en", MOMENTS[1])).toBe("Saturday, July 4 at 9:00 AM PDT");
  });

  it("the short form is a line of \"Maya has a time open\" to the letter", () => {
    for (const timeZone of ZONES.filter((zone): zone is string => zone !== null)) {
      for (const moment of MOMENTS) {
        // The email's line as it was written before this helper existed (the old `timeLine` of src/lib/waits/rules.ts),
        // and the email's own line today, which is written with the helper.
        const before = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(moment);
        const line = waitMessage("Maya", [moment.getTime()], timeZone).text.split("\n").at(-1);
        expect(momentWritten({ timeZone }, "en", moment, { day: "short" }), `${timeZone} ${moment.toISOString()}`).toBe(before);
        expect(line, `${timeZone} ${moment.toISOString()}`).toBe(before);
      }
    }
    expect(momentWritten({ timeZone: "America/New_York" }, "en", MOMENTS[0], { day: "short" })).toBe("Tue, Dec 1, 2:15 AM EST");
  });

  it("a time alone is the time in \"You have a call with Maya today at …\" to the letter", () => {
    for (const timeZone of ZONES.filter((zone): zone is string => zone !== null)) {
      for (const moment of MOMENTS) {
        const subject = hourReminderSubject("Maya", moment, new Date(moment.getTime() - 45 * 60_000), timeZone);
        expect(subject.endsWith(` at ${momentWritten({ timeZone }, "en", moment, { day: "none" })}`), `${timeZone} ${moment.toISOString()}: ${subject}`).toBe(true);
      }
    }
    expect(momentWritten({ timeZone: "America/New_York" }, "en", MOMENTS[0], { day: "none" })).toBe("2:15 AM EST");
    expect(momentWritten({ timeZone: "America/New_York" }, "en", MOMENTS[0], { day: "none", zone: false })).toBe("2:15 AM");
  });

  it("each part can be left out or added: the weekday, the year, the zone's name, the time", () => {
    const to = { timeZone: "America/New_York" };
    const at = MOMENTS[0];
    expect(momentWritten(to, "en", at, { weekday: false })).toBe("December 1 at 2:15 AM EST");
    expect(momentWritten(to, "en", at, { year: true })).toBe("Tuesday, December 1, 2026 at 2:15 AM EST");
    expect(momentWritten(to, "en", at, { zone: false })).toBe("Tuesday, December 1 at 2:15 AM");
    expect(momentWritten(to, "en", at, { weekday: false, year: true, zone: false })).toBe("December 1, 2026 at 2:15 AM");
    // A day alone, with and without its weekday and year. It has no zone's name.
    expect(momentWritten(to, "en", at, { time: false })).toBe("Tuesday, December 1");
    expect(momentWritten(to, "en", at, { time: false, weekday: false })).toBe("December 1");
    expect(momentWritten(to, "en", at, { time: false, year: true })).toBe("Tuesday, December 1, 2026");
    expect(momentWritten(to, "en", at, { time: false, weekday: false, year: true })).toBe("December 1, 2026");
    // The short form too.
    expect(momentWritten(to, "en", at, { day: "short", year: true, zone: false })).toBe("Tue, Dec 1, 2026, 2:15 AM");
    expect(momentWritten(to, "en", at, { day: "short", time: false, weekday: false, year: true })).toBe("Dec 1, 2026");
    expect(momentWritten(to, "en", at, { day: "short", time: false })).toBe("Tue, Dec 1");
  });

  it("is written in the RECEIVER's time zone: the same moment is another day for someone else", () => {
    const at = new Date("2026-12-01T03:30:00Z");
    expect(momentWritten({ timeZone: "America/Los_Angeles" }, "en", at)).toBe("Monday, November 30 at 7:30 PM PST");
    expect(momentWritten({ timeZone: "Asia/Tokyo" }, "en", at)).toBe("Tuesday, December 1 at 12:30 PM GMT+9");
    expect(momentWritten({ timeZone: "America/Los_Angeles" }, "en", at, { time: false })).toBe("Monday, November 30");
    expect(momentWritten({ timeZone: "Asia/Tokyo" }, "en", at, { time: false })).toBe("Tuesday, December 1");
  });
});

describe("a moment written for the receiver, in another language", () => {
  const berlin = { timeZone: "Europe/Berlin" };
  const tokyo = { timeZone: "Asia/Tokyo" };
  const at = new Date("2026-12-01T13:15:00Z");

  it("German: the same parts, as German writes them", () => {
    const whole = momentWritten(berlin, "de", at);
    expect(whole).toBe(whenSaid(berlin, at, "de"));
    expect(whole).toContain("Dienstag, 1. Dezember");
    expect(whole).toContain("14:15");
    expect(whole).not.toMatch(/Tuesday|December|PM/);
    expect(momentWritten(berlin, "de", at, { time: false })).toBe("Dienstag, 1. Dezember");
    expect(momentWritten(berlin, "de", at, { time: false, weekday: false, year: true })).toBe("1. Dezember 2026");
    const short = momentWritten(berlin, "de", at, { day: "short" });
    expect(short).toContain("Di., 1. Dez.");
    expect(short).toContain("14:15");
    const time = momentWritten(berlin, "de", at, { day: "none" });
    expect(time.startsWith("14:15")).toBe(true);
    expect(time).not.toContain("Dezember");
    expect(momentWritten(berlin, "de", at, { day: "none", zone: false })).toBe("14:15");
    expect(momentWritten(berlin, "de", at, { year: true })).toContain("1. Dezember 2026");
  });

  it("Japanese: the same parts, as Japanese writes them", () => {
    const whole = momentWritten(tokyo, "ja", at);
    expect(whole).toBe(whenSaid(tokyo, at, "ja"));
    expect(whole).toContain("12月1日火曜日");
    expect(whole).toContain("22:15");
    expect(whole).not.toMatch(/Tuesday|December|PM/);
    expect(momentWritten(tokyo, "ja", at, { time: false })).toBe("12月1日火曜日");
    expect(momentWritten(tokyo, "ja", at, { time: false, year: true })).toBe("2026年12月1日火曜日");
    expect(momentWritten(tokyo, "ja", at, { day: "none", zone: false })).toBe("22:15");
    expect(momentWritten(tokyo, "ja", at, { day: "short" })).toContain("12月1日(火)");
  });

  it("the receiver's time zone counts in every language: 22:15 in Tokyo is 14:15 in Berlin", () => {
    expect(momentWritten(berlin, "ja", at, { day: "none", zone: false })).toBe("14:15");
    expect(momentWritten(tokyo, "de", at, { day: "none", zone: false })).toBe("22:15");
    // Just after midnight in Tokyo is still the day before in Berlin.
    const late = new Date("2026-12-01T15:30:00Z");
    expect(momentWritten(tokyo, "de", late, { time: false })).toBe("Mittwoch, 2. Dezember");
    expect(momentWritten(berlin, "de", late, { time: false })).toBe("Dienstag, 1. Dezember");
  });
});

describe("a moment inside a sentence follows that sentence's language", () => {
  const to = { timeZone: "Europe/Berlin" };
  const at = new Date("2026-12-01T13:15:00Z");
  const ENGLISH_WORDS = { booked: "Your call is on {when}.", moved: "Your call moved to {when}." };
  /** A German receiver's words: one sentence translated, one still waiting for its translation. */
  const hers = translated(ENGLISH_WORDS, { booked: [ENGLISH_WORDS.booked, "Dein Gespräch ist am {when}."] });

  it("a translated sentence gets its moment in the receiver's language", () => {
    expect(hers.booked).toBe("Dein Gespräch ist am {when}.");
    expect(momentInSentence(to, at, hers.booked, ENGLISH_WORDS.booked, "de")).toBe(momentWritten(to, "de", at));
    expect(momentInSentence(to, at, hers.booked, ENGLISH_WORDS.booked, "de", { time: false })).toBe("Dienstag, 1. Dezember");
  });

  it("a sentence that still waits for its translation gets English: nobody reads \"moved to Dienstag, 1. Dezember\"", () => {
    expect(hers.moved).toBe(ENGLISH_WORDS.moved);
    expect(momentInSentence(to, at, hers.moved, ENGLISH_WORDS.moved, "de")).toBe(whenFor(to, at));
    expect(momentInSentence(to, at, hers.moved, ENGLISH_WORDS.moved, "de")).toBe("Tuesday, December 1 at 2:15 PM GMT+1");
    expect(momentInSentence(to, at, hers.moved, ENGLISH_WORDS.moved, "de", { time: false })).toBe("Tuesday, December 1");
    // On a test server that marks what waits, the marked sentence is still one that waits.
    expect(momentInSentence(to, at, shownWaiting(ENGLISH_WORDS.moved), ENGLISH_WORDS.moved, "de")).toBe(whenFor(to, at));
  });

  it("an English receiver's sentence is English, whatever it holds", () => {
    expect(momentInSentence(to, at, ENGLISH_WORDS.booked, ENGLISH_WORDS.booked, "en")).toBe(whenFor(to, at));
  });
});

describe("a plain day inside a sentence", () => {
  it("English leaves it as it is kept, which is how the emails have always written it", () => {
    expect(dayWritten("2026-12-01", "en")).toBe("2026-12-01");
  });

  it("another language writes it out its own way, with the year", () => {
    expect(dayWritten("2026-12-01", "de")).toBe("1. Dez. 2026");
    expect(dayWritten("2026-12-01", "ja")).toBe("2026年12月1日");
  });

  it("what is no day is handed back as it came", () => {
    expect(dayWritten("2026-02-30", "de")).toBe("2026-02-30");
    expect(dayWritten("soon", "de")).toBe("soon");
  });
});
