import { describe, expect, it, vi } from "vitest";

// Nothing is read from the database here: the subject's time is written by the file `whenFor` lives beside, which opens it.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { BOOKING_EMAIL } from "@/lib/booking/email-words";
import { translated } from "@/lib/home/translated";
import { momentWritten } from "@/lib/moment-written";
import { dueReminders, hourReminderSubject, reminderCutFromEmail, reminderExpiresAt } from "./reminder-rules";

const S = new Date("2026-11-10T20:00:00Z");
const before = (hours: number, minutes = 0) => new Date(S.getTime() - hours * 3_600_000 - minutes * 60_000);

describe("dueReminders", () => {
  it("sends the day-before reminder only in the hour after the 24-hour mark", () => {
    expect(dueReminders(S, before(24, 30))).toEqual([]);
    expect(dueReminders(S, before(24))).toEqual(["day"]);
    expect(dueReminders(S, before(23, 30))).toEqual(["day"]);
    expect(dueReminders(S, before(22, 59))).toEqual([]); // the helper was down: too late, do not send a stale one
  });

  it("sends the hour-before reminder between 60 and 30 minutes before", () => {
    expect(dueReminders(S, before(1))).toEqual(["hour"]);
    expect(dueReminders(S, before(0, 31))).toEqual(["hour"]);
    expect(dueReminders(S, before(0, 29))).toEqual([]);
  });

  it("sends the room-open reminder from 5 minutes before until the start", () => {
    expect(dueReminders(S, before(0, 5))).toEqual(["open"]);
    expect(dueReminders(S, before(0, 1))).toEqual(["open"]);
    expect(dueReminders(S, S)).toEqual([]);
    expect(dueReminders(S, new Date(S.getTime() + 60_000))).toEqual([]);
  });
});

describe("until when a reminder is still worth sending", () => {
  it("the day-before and the hour-before reminders are dropped well before the call", () => {
    expect(reminderExpiresAt("day", S)).toEqual(before(12));
    expect(reminderExpiresAt("hour", S)).toEqual(before(0, 5));
  });
  it("\"the room is open\" is dropped 5 minutes after the start, however long the call is", () => {
    // It used to be kept until the call's end: hours late for a long call, and still saying the call "starts at".
    expect(reminderExpiresAt("open", S)).toEqual(new Date(S.getTime() + 5 * 60_000));
  });
});

describe("which reminders are no longer sent by email (plans/140)", () => {
  it("only the hour-before reminder still goes, also for a call that was moved", () => {
    expect(reminderCutFromEmail("reminder:call-1:user-1:hour")).toBe(false);
    expect(reminderCutFromEmail("reminder:call-1:user-1:hour:m2")).toBe(false);
    expect(reminderCutFromEmail("reminder:call-1:user-1:day")).toBe(true);
    expect(reminderCutFromEmail("reminder:call-1:user-1:day:m1")).toBe(true);
    expect(reminderCutFromEmail("reminder:call-1:user-1:open")).toBe(true);
  });
  it("the host's reminder of a request that runs out is not sent", () => {
    expect(reminderCutFromEmail("expiring:booking-1")).toBe(true);
  });
  it("no other email is touched", () => {
    for (const key of ["accepted:booking-1:customer", "month-reminder:abc", "refund-request:abc:reminder", "card_reminder:booking-1:customer", "requests:host-1:1700000000000", ""]) {
      expect(reminderCutFromEmail(key)).toBe(false);
    }
  });
});

describe("the subject of the hour-before reminder", () => {
  const at = (iso: string) => new Date(iso);
  it("names the time, with \"today\", in the person's own time zone", () => {
    // 2:00 PM in New York, written 45 minutes before.
    expect(hourReminderSubject("Maya Lopez", at("2026-12-19T19:00:00Z"), at("2026-12-19T18:15:00Z"), "America/New_York")).toBe("You have a call with Maya Lopez today at 2:00 PM EST");
    // The same call for someone in Los Angeles.
    expect(hourReminderSubject("Ava Kim", at("2026-12-19T19:00:00Z"), at("2026-12-19T18:15:00Z"), "America/Los_Angeles")).toBe("You have a call with Ava Kim today at 11:00 AM PST");
  });
  it("leaves the day word out for a call just after midnight", () => {
    // 12:15 AM in New York, written at 11:30 PM the evening before.
    expect(hourReminderSubject("Maya Lopez", at("2026-12-20T05:15:00Z"), at("2026-12-20T04:30:00Z"), "America/New_York")).toBe("You have a call with Maya Lopez at 12:15 AM EST");
  });

  // plans/171, part 5, piece 5b: the subject is written in the receiver's language. With "today" and without are
  // two sentences; the time, and a stand-in for a missing name, follow the sentence they stand in.
  const GERMAN = {
    words: translated(BOOKING_EMAIL, { hourSubjectToday: [BOOKING_EMAIL.hourSubjectToday, "Heute um {time} hast du einen Anruf mit {name}"], hourSubject: [BOOKING_EMAIL.hourSubject, "Um {time} hast du einen Anruf mit {name}"] }),
    language: "de" as const,
  };
  const yourHost = (inside: string) => (inside === "de" ? "deine Gastgeberin" : "your host");
  it("for a German receiver: the German sentence, with the time written the German way where the translator put it", () => {
    const time = momentWritten({ timeZone: "America/New_York" }, "de", at("2026-12-19T19:00:00Z"), { day: "none" });
    expect(time).toContain("14:00");
    expect(hourReminderSubject("Maya Lopez", at("2026-12-19T19:00:00Z"), at("2026-12-19T18:15:00Z"), "America/New_York", GERMAN)).toBe(`Heute um ${time} hast du einen Anruf mit Maya Lopez`);
    const night = momentWritten({ timeZone: "America/New_York" }, "de", at("2026-12-20T05:15:00Z"), { day: "none" });
    expect(hourReminderSubject("Maya Lopez", at("2026-12-20T05:15:00Z"), at("2026-12-20T04:30:00Z"), "America/New_York", GERMAN)).toBe(`Um ${night} hast du einen Anruf mit Maya Lopez`);
    expect(hourReminderSubject(yourHost, at("2026-12-19T19:00:00Z"), at("2026-12-19T18:15:00Z"), "America/New_York", GERMAN)).toBe(`Heute um ${time} hast du einen Anruf mit deine Gastgeberin`);
  });
  it("a subject that still waits for its translation is English whole: the time and the stand-in too", () => {
    const half = { words: translated(BOOKING_EMAIL, { hourSubject: [BOOKING_EMAIL.hourSubject, "Um {time} hast du einen Anruf mit {name}"] }), language: "de" as const };
    expect(hourReminderSubject(yourHost, at("2026-12-19T19:00:00Z"), at("2026-12-19T18:15:00Z"), "America/New_York", half)).toBe("You have a call with your host today at 2:00 PM EST");
    // English, named or not: to the letter what it was.
    expect(hourReminderSubject(yourHost, at("2026-12-19T19:00:00Z"), at("2026-12-19T18:15:00Z"), "America/New_York")).toBe("You have a call with your host today at 2:00 PM EST");
    expect(hourReminderSubject("Maya Lopez", at("2026-12-19T19:00:00Z"), at("2026-12-19T18:15:00Z"), "America/New_York", { words: BOOKING_EMAIL, language: "en" })).toBe("You have a call with Maya Lopez today at 2:00 PM EST");
  });
});

