import { afterEach, describe, expect, it } from "vitest";
import { appleCalendarOpenFor, appleStillFetches, feedPrint, isFeedSecret, onAppleDevice, subscribeUrl } from "./apple";
import { CALENDAR_SENTENCE, calendarFeed } from "./ics";

const kept = { ...process.env };
afterEach(() => {
  process.env = { ...kept };
});

describe("Subscribe in Apple Calendar: the plain parts (plans/145, part 5)", () => {
  it("is open for nobody until switched on, for a named test person, or for everybody", () => {
    process.env.PUBLIC_APP_URL = "https://creatorblvd.com";
    delete process.env.APPLE_CALENDAR;
    delete process.env.APPLE_CALENDAR_TESTERS;
    expect(appleCalendarOpenFor("tom@example.test")).toBe(false);
    process.env.APPLE_CALENDAR_TESTERS = "Tom@Example.test";
    expect(appleCalendarOpenFor("tom@example.test")).toBe(true);
    expect(appleCalendarOpenFor("maya@example.test")).toBe(false);
    process.env.APPLE_CALENDAR = "on";
    expect(appleCalendarOpenFor("maya@example.test")).toBe(true);
  });

  it("makes an address that begins with webcal, on the site's own name, with the secret at its end", () => {
    process.env.PUBLIC_APP_URL = "https://creatorblvd.com";
    const secret = "b".repeat(43);
    expect(subscribeUrl(secret)).toBe(`webcal://creatorblvd.com/api/calendar/feed/${secret}`);
    expect(isFeedSecret(secret)).toBe(true);
    for (const none of ["", "short", "b".repeat(44), `${"b".repeat(42)}/`, `${"b".repeat(42)}.`]) expect(isFeedSecret(none)).toBe(false);
    expect(feedPrint(secret)).toMatch(/^[0-9a-f]{64}$/);
    expect(feedPrint(secret)).not.toContain(secret);
  });

  it("knows a browser on an iPhone, an iPad or a Mac, and no other", () => {
    expect(onAppleDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")).toBe(true);
    expect(onAppleDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")).toBe(true);
    expect(onAppleDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")).toBe(false);
    expect(onAppleDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")).toBe(false);
    expect(onAppleDevice(null)).toBe(false);
  });

  it("counts a subscription while Apple fetched within 14 days", () => {
    const now = new Date("2026-12-17T12:00:00Z");
    expect(appleStillFetches(new Date("2026-12-04T12:00:00Z"), now)).toBe(true);
    expect(appleStillFetches(new Date("2026-12-03T11:59:00Z"), now)).toBe(false);
    expect(appleStillFetches(null, now)).toBe(false);
  });

  it("writes a list of several calls with no method, no sender and no guest", () => {
    const file = calendarFeed({
      name: "Creator Blvd",
      writtenAt: new Date("2026-12-17T12:00:00Z"),
      events: [
        { uid: "call-1-customer", count: 0, title: "Call with Maya Lopez (Creator Blvd)", sentence: CALENDAR_SENTENCE, startsAt: new Date("2026-12-23T14:00:00Z"), endsAt: new Date("2026-12-23T14:30:00Z"), page: "https://creatorblvd.com/calls/1" },
        { uid: "call-2-customer", count: 3, title: "Call with Sam, the baker (Creator Blvd)", sentence: CALENDAR_SENTENCE, startsAt: new Date("2026-12-24T14:00:00Z"), endsAt: new Date("2026-12-24T14:30:00Z"), page: "https://creatorblvd.com/calls/2" },
      ],
    });
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(file.split("\r\n").filter((line) => line === "BEGIN:VEVENT").length).toBe(2);
    expect(file).toContain("X-WR-CALNAME:Creator Blvd\r\n");
    expect(file).toContain("UID:call-1-customer\r\nDTSTAMP:20261217T120000Z\r\nDTSTART:20261223T140000Z\r\nDTEND:20261223T143000Z\r\n");
    expect(file).toContain("SUMMARY:Call with Sam\\, the baker (Creator Blvd)\r\n");
    // (A long line is folded: put together again before it is read.)
    expect(file.replace(/\r\n /g, "")).toContain("DESCRIPTION:To move or cancel this call\\, open it on Creator Blvd.\\nhttps://creatorblvd.com/calls/2\r\n");
    expect(file).toContain("SEQUENCE:3\r\nSTATUS:CONFIRMED\r\n");
    expect(file).not.toContain("CANCELLED");
    expect(file).toContain("SEQUENCE:0\r\nSTATUS:CONFIRMED\r\n");
    expect(file).not.toMatch(/METHOD|ORGANIZER|ATTENDEE|mailto|@/);
    expect(calendarFeed({ name: "Creator Blvd", writtenAt: new Date(), events: [] })).toContain("BEGIN:VCALENDAR\r\n");
  });
});
