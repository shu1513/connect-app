import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { calendarFilePage, entryFile, FILE_KEY_MINUTES, fileKeyFor, fileKeyHolds, googleCalendarLink, outlookCalendarLink, type CalendarEntry } from "./button";
import { CALENDAR_SENTENCE, calendarTitle, calendarUid } from "./ics";

// plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a

const CALL = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const entry: CalendarEntry = {
  uid: calendarUid(CALL, "customer"),
  count: 0,
  title: calendarTitle("Maya Lopez"),
  sentence: CALENDAR_SENTENCE,
  startsAt: new Date("2026-12-23T22:00:00.000Z"),
  endsAt: new Date("2026-12-23T22:30:00.000Z"),
  page: `https://example.test/calls/${CALL}`,
};

describe("the two links of the \"Add to calendar\" button", () => {
  it("Google Calendar: the exact address", () => {
    expect(googleCalendarLink(entry)).toBe(
      "https://calendar.google.com/calendar/render?action=TEMPLATE" +
        "&text=Call%20with%20Maya%20Lopez%20(Creator%20Blvd)" +
        "&dates=20261223T220000Z/20261223T223000Z" +
        `&details=To%20move%20or%20cancel%20this%20call%2C%20open%20it%20on%20Creator%20Blvd.%0Ahttps%3A%2F%2Fexample.test%2Fcalls%2F${CALL}` +
        `&location=https%3A%2F%2Fexample.test%2Fcalls%2F${CALL}`,
    );
  });

  it("Outlook, for a private account: the exact address", () => {
    expect(outlookCalendarLink(entry)).toBe(
      "https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent" +
        "&subject=Call%20with%20Maya%20Lopez%20(Creator%20Blvd)" +
        "&startdt=2026-12-23T22:00:00Z&enddt=2026-12-23T22:30:00Z" +
        `&body=To%20move%20or%20cancel%20this%20call%2C%20open%20it%20on%20Creator%20Blvd.%0Ahttps%3A%2F%2Fexample.test%2Fcalls%2F${CALL}` +
        `&location=https%3A%2F%2Fexample.test%2Fcalls%2F${CALL}`,
    );
  });

  it("read back, each link says the same as the file: the title, the moments in world time, the sentence and the call's address", () => {
    const google = new URL(googleCalendarLink(entry)).searchParams;
    expect([google.get("action"), google.get("text"), google.get("dates"), google.get("details"), google.get("location")]).toEqual(["TEMPLATE", "Call with Maya Lopez (Creator Blvd)", "20261223T220000Z/20261223T223000Z", `To move or cancel this call, open it on Creator Blvd.\n${entry.page}`, entry.page]);
    const outlook = new URL(outlookCalendarLink(entry)).searchParams;
    expect([outlook.get("path"), outlook.get("rru"), outlook.get("subject"), outlook.get("startdt"), outlook.get("enddt"), outlook.get("body"), outlook.get("location")]).toEqual(["/calendar/action/compose", "addevent", "Call with Maya Lopez (Creator Blvd)", "2026-12-23T22:00:00Z", "2026-12-23T22:30:00Z", `To move or cancel this call, open it on Creator Blvd.\n${entry.page}`, entry.page]);
  });

  it("a name cannot add a field of its own to a link, and nothing about money or an address is in one", () => {
    const odd = { ...entry, title: calendarTitle("Maya & Co #1 &location=elsewhere") };
    for (const link of [googleCalendarLink(odd), outlookCalendarLink(odd)]) {
      const fields = new URL(link).searchParams;
      expect(fields.get("text") ?? fields.get("subject")).toBe("Call with Maya & Co #1 &location=elsewhere (Creator Blvd)");
      expect(fields.getAll("location")).toEqual([entry.page]);
    }
    for (const link of [googleCalendarLink(entry), outlookCalendarLink(entry)]) expect(decodeURIComponent(link)).not.toMatch(/@|pay|paid|held|charge|price|\$|refund|card/i);
  });

  it("the file of the third choice is the plain entry of that call", () => {
    const file = entryFile(entry, new Date("2026-12-17T18:05:09.123Z"));
    expect(file).toContain(`UID:call-${CALL}-customer\r\n`);
    expect(file).toContain("DTSTART:20261223T220000Z\r\n");
    expect(file).not.toMatch(/METHOD|ORGANIZER|ATTENDEE|mailto:|@/);
  });
});

describe("the key in the file's address for the phone app", () => {
  const before = process.env.BETTER_AUTH_SECRET;
  beforeEach(() => {
    process.env.BETTER_AUTH_SECRET = "a-secret-for-this-test";
  });
  afterEach(() => {
    process.env.BETTER_AUTH_SECRET = before;
  });
  const now = new Date("2026-12-17T18:00:00.000Z");
  const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

  it("holds for its call and its person, for a few minutes", () => {
    const key = fileKeyFor(CALL, "tom", now);
    expect(key).toMatch(/^[0-9]{13}\.[A-Za-z0-9_-]{43}$/);
    expect(fileKeyHolds(key, CALL, "tom", now)).toBe(true);
    expect(fileKeyHolds(key, CALL, "tom", later(FILE_KEY_MINUTES - 1))).toBe(true);
    expect(fileKeyHolds(key, CALL, "tom", later(FILE_KEY_MINUTES))).toBe(false);
    expect(FILE_KEY_MINUTES).toBe(5);
  });

  it("is of no use for another person or another call", () => {
    const key = fileKeyFor(CALL, "tom", now);
    expect(fileKeyHolds(key, CALL, "maya", now)).toBe(false);
    expect(fileKeyHolds(key, "00000000-0000-4000-8000-000000000000", "tom", now)).toBe(false);
  });

  it("cannot be made to last longer, and nothing else passes for one", () => {
    const [until, mark] = fileKeyFor(CALL, "tom", now).split(".");
    expect(fileKeyHolds(`${Number(until) + 3_600_000}.${mark}`, CALL, "tom", now)).toBe(false);
    expect(fileKeyHolds(`${until}.${mark.slice(0, -1)}A`, CALL, "tom", now)).toBe(false);
    for (const odd of ["", "1", `${until}.`, `.${mark}`, `${until}.${mark}.more`, `${until}${mark}`, "undefined"]) expect(fileKeyHolds(odd, CALL, "tom", now), odd).toBe(false);
  });

  it("a key made with another secret does not hold", () => {
    const key = fileKeyFor(CALL, "tom", now);
    process.env.BETTER_AUTH_SECRET = "another-secret";
    expect(fileKeyHolds(key, CALL, "tom", now)).toBe(false);
  });

  it("the file's address, with and without a key", () => {
    expect(calendarFilePage(CALL)).toBe(`/calls/${CALL}/calendar`);
    expect(calendarFilePage(CALL, "1.abc")).toBe(`/calls/${CALL}/calendar?key=1.abc`);
  });
});
