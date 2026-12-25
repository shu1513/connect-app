import { describe, expect, it } from "vitest";
import { CHECK_IN_WORDS, checkInDay, checkInDayWords, checkInHour, checkInTellNow, checkInToday, isBellKind, isCheckInWhen, isPlainDay, mayRemindOn, reminderMark, tidyReminderText } from "./check-in";
import { dueSaid, REMINDER_ENGLISH } from "./reminder-words";
import { LIST_WORDS, listSaid } from "./list-words";

describe("the day of a reminder (plans/158)", () => {
  it('"Next week" is seven days on, across the end of a month and of a year', () => {
    expect(checkInDay("week", "2026-12-21")).toBe("2026-12-28");
    expect(checkInDay("week", "2026-12-28")).toBe("2027-01-04");
    expect(checkInDay("week", "2027-02-25")).toBe("2027-03-04");
  });

  it('"Next month" is the same day number in the next month', () => {
    expect(checkInDay("month", "2026-12-21")).toBe("2027-01-21");
    expect(checkInDay("month", "2027-03-05")).toBe("2027-04-05");
  });

  it("or that month's last day when it is shorter", () => {
    expect(checkInDay("month", "2027-01-31")).toBe("2027-02-28");
    expect(checkInDay("month", "2028-01-31")).toBe("2028-02-29");
    expect(checkInDay("month", "2027-05-31")).toBe("2027-06-30");
    expect(checkInDay("month", "2027-01-29")).toBe("2027-02-28");
  });

  it("only the two choices are choices", () => {
    expect(isCheckInWhen("week")).toBe(true);
    expect(isCheckInWhen("month")).toBe(true);
    for (const other of ["", "year", "Week", null, undefined, 7]) expect(isCheckInWhen(other)).toBe(false);
  });
});

describe("today, where she is", () => {
  const lateEvening = new Date("2026-12-22T03:30:00Z");
  it("is the day of her saved time zone", () => {
    expect(checkInToday("America/Los_Angeles", lateEvening)).toBe("2026-12-21");
    expect(checkInToday("Europe/London", lateEvening)).toBe("2026-12-22");
  });
  it("is the day of the world's clock with no time zone saved, or with one that is not real", () => {
    expect(checkInToday(null, lateEvening)).toBe("2026-12-22");
    expect(checkInToday("", lateEvening)).toBe("2026-12-22");
    expect(checkInToday("Not/AZone", lateEvening)).toBe("2026-12-22");
  });
});

describe("when her phone is told (part 2): from 9 in the morning of the day, where she is", () => {
  it("the hour is that of her saved time zone, or of the world's clock with none or one that is not real", () => {
    const moment = new Date("2026-12-28T16:59:00Z");
    expect(checkInHour("America/Los_Angeles", moment)).toBe(8);
    expect(checkInHour("Europe/London", moment)).toBe(16);
    expect(checkInHour(null, moment)).toBe(16);
    expect(checkInHour("Not/AZone", moment)).toBe(16);
    // Midnight is hour 0, never 24.
    expect(checkInHour("Europe/London", new Date("2026-12-28T00:10:00Z"))).toBe(0);
  });
  it("not before 9 on the day, from 9 on, and on any later day at any hour", () => {
    const zone = "America/Los_Angeles";
    expect(checkInTellNow("2026-12-28", zone, new Date("2026-12-28T16:59:00Z"))).toBe(false);
    expect(checkInTellNow("2026-12-28", zone, new Date("2026-12-28T17:00:00Z"))).toBe(true);
    // The evening before, where she is: not yet her day, though it is the 28th in London.
    expect(checkInTellNow("2026-12-28", zone, new Date("2026-12-28T03:00:00Z"))).toBe(false);
    expect(checkInTellNow("2026-12-28", "Europe/London", new Date("2026-12-28T09:00:00Z"))).toBe(true);
    // A helper that was down on the day tells her the next morning, early or not.
    expect(checkInTellNow("2026-12-28", zone, new Date("2026-12-29T09:00:00Z"))).toBe(true);
    expect(checkInTellNow("2026-12-28", null, new Date("2026-12-28T08:59:00Z"))).toBe(false);
    expect(checkInTellNow("2026-12-28", null, new Date("2026-12-28T09:00:00Z"))).toBe(true);
  });
});

describe("the words", () => {
  it("a day is said in two words, the same everywhere", () => {
    expect(checkInDayWords("2026-12-28")).toBe("Dec 28");
    expect(checkInDayWords("2027-01-04")).toBe("Jan 4");
    expect(CHECK_IN_WORDS.set("2026-12-28")).toBe("Reminder: Dec 28");
  });
  it("the row on the home page names the person", () => {
    expect(CHECK_IN_WORDS.due("Sam Rivera")).toBe("Check in with Sam Rivera");
    expect(CHECK_IN_WORDS.bell("Sam Rivera")).toBe("Remind me to check in with Sam Rivera");
  });
  it("several people are named as a list is said (plans/159)", () => {
    // (`namesInWords` stood here until plans/171, piece 3a: the one list helper says the same English, to the letter.)
    const namesInWords = (names: string[]) => listSaid(LIST_WORDS, names, "en");
    expect(namesInWords([])).toBe("");
    expect(namesInWords(["Sam"])).toBe("Sam");
    expect(namesInWords(["Sam", "Priya"])).toBe("Sam and Priya");
    expect(namesInWords(["Sam", "Priya", "Leo"])).toBe("Sam, Priya and Leo");
    expect(namesInWords(["Sam", "Priya", "Leo", "Ana"])).toBe("Sam, Priya, Leo and Ana");
    // The row of several people and the one-person sentence are the same sentence (the area "reminders", piece 3r).
    expect(dueSaid(REMINDER_ENGLISH, ["Sam"])).toBe(CHECK_IN_WORDS.due("Sam"));
    expect(dueSaid(REMINDER_ENGLISH, ["Sam", "Priya", "Leo"])).toBe(`Check in with ${namesInWords(["Sam", "Priya", "Leo"])}`);
  });
  it("the bell's kind is one person and no words; anything else is not", () => {
    expect(isBellKind({ text: "", people: ["sam"] })).toBe(true);
    expect(isBellKind({ text: "Send the recipe", people: ["sam"] })).toBe(false);
    expect(isBellKind({ text: "", people: ["sam", "priya"] })).toBe(false);
    expect(isBellKind({ text: "Order paper", people: [] })).toBe(false);
    expect(isBellKind({ text: "", people: [] })).toBe(false);
  });
});

describe("a reminder made on her calendar (plans/159)", () => {
  it("her words are kept on one line, with no room at either end", () => {
    expect(tidyReminderText("  Send   the\nrecipe \t")).toBe("Send the recipe");
    expect(tidyReminderText(" \n ")).toBe("");
  });
  it("a day is a real day of the calendar, written plainly", () => {
    expect(isPlainDay("2026-12-28")).toBe(true);
    expect(isPlainDay("2028-02-29")).toBe(true);
    expect(isPlainDay("2027-02-29")).toBe(false);
    expect(isPlainDay("2026-13-01")).toBe(false);
    // Further than her calendar goes: she could never go to that day to remove it.
    expect(isPlainDay("2300-01-01")).toBe(false);
    expect(isPlainDay("2026-12-28T10:00")).toBe(false);
    expect(isPlainDay("28.12.2026")).toBe(false);
    expect(isPlainDay(20261228)).toBe(false);
    expect(isPlainDay(null)).toBe(false);
  });
  it("today or later, and the day before for a browser that is behind her saved time zone", () => {
    expect(mayRemindOn("2026-12-28", "2026-12-28")).toBe(true);
    expect(mayRemindOn("2027-06-01", "2026-12-28")).toBe(true);
    expect(mayRemindOn("2026-12-27", "2026-12-28")).toBe(true);
    expect(mayRemindOn("2026-12-26", "2026-12-28")).toBe(false);
    // Over the turn of a year.
    expect(mayRemindOn("2026-12-31", "2027-01-01")).toBe(true);
    expect(mayRemindOn("2026-12-30", "2027-01-01")).toBe(false);
  });
  it("the mark on the calendar: a first name and how many more, never her words", () => {
    expect(reminderMark([])).toBe("");
    expect(reminderMark([{ id: "a", name: "Sam Rivera" }])).toBe("Sam");
    expect(reminderMark([{ id: "a", name: "  Priya  Shah " }, { id: "b", name: "Sam Rivera" }])).toBe("Priya +1");
    expect(reminderMark([{ id: "a", name: "Sam" }, { id: "b", name: "Priya" }, { id: "c", name: "Leo" }])).toBe("Sam +2");
  });
});
