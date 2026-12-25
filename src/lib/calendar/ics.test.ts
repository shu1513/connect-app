import { describe, expect, it } from "vitest";
import { CALENDAR_SENTENCE, calendarFile, calendarTitle, calendarUid, methodOf, otherPersonNamed, type CalendarFileFacts } from "./ics";

// plans/145-calls-in-your-own-calendar/01-invitation-in-the-emails.md

const CALL = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const facts: CalendarFileFacts = {
  kind: "invitation",
  uid: calendarUid(CALL, "customer"),
  count: 0,
  to: { name: "Tom Baker", email: "tom@example.test" },
  from: "contact@example.test",
  title: calendarTitle("Maya Lopez"),
  sentence: CALENDAR_SENTENCE,
  startsAt: new Date("2026-12-23T22:00:00.000Z"),
  endsAt: new Date("2026-12-23T22:30:00.000Z"),
  page: `https://example.test/calls/${CALL}`,
  writtenAt: new Date("2026-12-17T18:05:09.123Z"),
};

/** The file's lines as a calendar reads them: folded lines put together again. */
const lines = (file: string) => file.replace(/\r\n /g, "").split("\r\n");
/** The value of one field, by its name up to the first ":" or ";". */
const field = (file: string, name: string) => lines(file).find((line) => line.startsWith(`${name}:`) || line.startsWith(`${name};`));

describe("the calendar file that goes with an email about a booked call", () => {
  it("an invitation, line by line", () => {
    expect(lines(calendarFile(facts))).toEqual([
      "BEGIN:VCALENDAR",
      "PRODID:-//Creator Blvd//Calls//EN",
      "VERSION:2.0",
      "CALSCALE:GREGORIAN",
      "METHOD:REQUEST",
      "BEGIN:VEVENT",
      `UID:call-${CALL}-customer`,
      "DTSTAMP:20261217T180509Z",
      "DTSTART:20261223T220000Z",
      "DTEND:20261223T223000Z",
      "SUMMARY:Call with Maya Lopez (Creator Blvd)",
      `DESCRIPTION:To move or cancel this call\\, open it on Creator Blvd.\\nhttps://example.test/calls/${CALL}`,
      `LOCATION:https://example.test/calls/${CALL}`,
      'ORGANIZER;CN="Creator Blvd":mailto:contact@example.test',
      'ATTENDEE;CN="Tom Baker";ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=FALSE:mailto:tom@example.test',
      "SEQUENCE:0",
      "STATUS:CONFIRMED",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]);
  });

  it("a cancellation is the same entry, taken out: the same number, the kind and the state changed", () => {
    const invitation = calendarFile({ ...facts, count: 1 });
    const cancellation = calendarFile({ ...facts, kind: "cancellation", count: 2 });
    expect(field(cancellation, "METHOD")).toBe("METHOD:CANCEL");
    expect(field(cancellation, "STATUS")).toBe("STATUS:CANCELLED");
    expect(field(cancellation, "SEQUENCE")).toBe("SEQUENCE:2");
    for (const name of ["UID", "DTSTART", "DTEND", "SUMMARY", "ORGANIZER", "ATTENDEE"]) expect(field(cancellation, name), name).toBe(field(invitation, name));
    expect([methodOf(invitation), methodOf(cancellation)]).toEqual(["REQUEST", "CANCEL"]);
  });

  it("the two people of a call have a number each, and a number never holds a time", () => {
    expect(calendarUid(CALL, "host")).toBe(`call-${CALL}-host`);
    expect(calendarUid(CALL, "host")).not.toBe(calendarUid(CALL, "customer"));
    const moved = calendarFile({ ...facts, count: 1, startsAt: new Date("2026-12-24T23:00:00.000Z"), endsAt: new Date("2026-12-24T23:30:00.000Z") });
    expect(field(moved, "UID")).toBe(field(calendarFile(facts), "UID"));
    expect(field(moved, "DTSTART")).toBe("DTSTART:20261224T230000Z");
  });

  it("every line ends the way the standard asks, and no line is longer than 75 bytes", () => {
    const file = calendarFile({ ...facts, title: calendarTitle("Zoë Müller-Lüdenscheidt of the Very Long Name That Goes On And On 🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉") });
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(file.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    for (const line of file.split("\r\n")) expect(Buffer.byteLength(line, "utf8"), line).toBeLessThanOrEqual(75);
    // Folded, and whole again when the pieces are put together: no letter was cut in two.
    expect(file).toContain("\r\n ");
    expect(field(file, "SUMMARY")).toBe("SUMMARY:Call with Zoë Müller-Lüdenscheidt of the Very Long Name That Goes On And On 🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉 (Creator Blvd)");
  });

  it("a name cannot begin a new line or a new field", () => {
    const file = calendarFile({ ...facts, title: calendarTitle("Maya; Lopez, Jr.\\\nATTENDEE:mailto:other@example.test"), to: { name: 'Tom "T" Baker:;,\r\nATTENDEE:mailto:other@example.test', email: "tom@example.test\r\nATTENDEE:mailto:other@example.test" } });
    expect(field(file, "SUMMARY")).toBe("SUMMARY:Call with Maya\\; Lopez\\, Jr.\\\\\\nATTENDEE:mailto:other@example.test (Creator Blvd)");
    expect(field(file, "ATTENDEE")).toBe("ATTENDEE;CN=\"Tom 'T' Baker:;,  ATTENDEE:mailto:other@example.test\";ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=FALSE:mailto:tom@example.testATTENDEE:mailto:other@example.test");
    // Still one guest, and still nineteen lines.
    expect(lines(file).filter((line) => line.startsWith("ATTENDEE")).length).toBe(1);
    expect(lines(file).length).toBe(20);
  });

  it("says nothing about money, and holds one address besides the sender's: the receiver's", () => {
    const file = calendarFile(facts);
    expect(file).not.toMatch(/pay|paid|held|charge|price|\$|refund|card/i);
    expect(file.match(/mailto:[^\r\n]+/g)).toEqual(["mailto:contact@example.test", "mailto:tom@example.test"]);
    expect(CALENDAR_SENTENCE).toBe("To move or cancel this call, open it on Creator Blvd.");
  });

  it("asks for no answer: none is ever read", () => {
    for (const file of [calendarFile(facts), calendarFile({ ...facts, kind: "cancellation", count: 1 })]) {
      expect(field(file, "ATTENDEE")).toContain(";RSVP=FALSE:");
      expect(lines(file).join("\n")).not.toContain("RSVP=TRUE");
    }
  });

  it("the button's file is a plain entry: no method, no sender, no guest, no address at all, and the call's own number", () => {
    const { kind: _kind, to: _to, from: _from, ...plain } = { ...facts };
    void [_kind, _to, _from];
    const file = calendarFile({ ...plain, kind: "entry", count: 1 });
    expect(lines(file)).toEqual([
      "BEGIN:VCALENDAR",
      "PRODID:-//Creator Blvd//Calls//EN",
      "VERSION:2.0",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:call-${CALL}-customer`,
      "DTSTAMP:20261217T180509Z",
      "DTSTART:20261223T220000Z",
      "DTEND:20261223T223000Z",
      "SUMMARY:Call with Maya Lopez (Creator Blvd)",
      `DESCRIPTION:To move or cancel this call\\, open it on Creator Blvd.\\nhttps://example.test/calls/${CALL}`,
      `LOCATION:https://example.test/calls/${CALL}`,
      "SEQUENCE:1",
      "STATUS:CONFIRMED",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]);
    // No method: that is for a file sent to somebody, and would ask for a sender.
    expect(file).not.toMatch(/METHOD|ORGANIZER|ATTENDEE|mailto:|@/);
    expect(file).not.toMatch(/pay|paid|held|charge|price|\$|refund|card/i);
    // The same number as the file in the email, so a calendar that already has the call from there does not add it twice.
    expect(field(file, "UID")).toBe(field(calendarFile({ ...facts, count: 1 }), "UID"));
  });

  it("never names the other person by a name that holds an email address", () => {
    expect(otherPersonNamed("Maya Lopez", "host")).toBe("Maya Lopez");
    expect(otherPersonNamed("tom@example.test", "customer")).toBe("your customer");
    expect(otherPersonNamed("Maya (maya@example.test)", "host")).toBe("your host");
    expect(otherPersonNamed("  ", "customer")).toBe("your customer");
    expect(otherPersonNamed(null, "host")).toBe("your host");
    // So the title of a host's entry holds no address when her customer saved his address as his name.
    expect(calendarFile({ ...facts, title: calendarTitle(otherPersonNamed("tom@example.test", "customer")), to: { name: "Maya Lopez", email: "maya@example.test" } })).not.toContain("tom@example.test");
  });
});
