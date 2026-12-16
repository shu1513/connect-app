import type { AppCalendar, AppCalendarCut } from "../../../src/lib/app-door/types";
import { choicesOf, clockDate, clockOf, clockRead, cutBody, dayRead, dayWithClock, doneOf, hoursStamp, isCalendar, keepCardOf, proposeWeekOf, savedHoursOf, stampDate, stampOf, stampWords, startPicks, wordsOf } from "./calendar-rules";

const choice = (value: number, words: string) => ({ value, words });
const calendar: AppCalendar = {
  paused: null,
  title: "Available hours",
  intro: "People can ask you for a call in the hours you set here.",
  hours: {
    title: "Your weekly hours",
    zoneWords: "Times are in your calendar's time zone (Europe/Berlin).",
    none: null,
    list: [{ id: "h1", words: "Monday, 6:00 PM to 9:00 PM", weekday: 1, from: "18:00", to: "21:00", membersOnly: false, tag: null, locked: null }],
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    labels: { day: "Day", from: "From", to: "To", add: "Add hours", change: "Change these hours", save: "Save", remove: "Remove" },
    midnight: "To end at midnight, enter 00:00.",
    membersTick: null,
  },
  grid: {
    timeZone: "Europe/Berlin",
    today: "2026-12-07",
    weekly: [{ id: "h1", weekday: 1, startMinute: 1080, endMinute: 1260, membersOnly: false }],
    dates: [{ day: "2026-12-14", hours: [] }],
    off: [{ startsAt: "2026-12-24T08:00:00.000Z", endsAt: "2026-12-26T08:00:00.000Z" }],
    membersLocked: null,
  },
  own: null,
  off: { title: "Time off", words: "A holiday.", list: [], labels: { from: "From", to: "To", add: "Add time off", remove: "Remove" } },
  kept: {
    title: "A time for one person",
    words: "Keep a time for someone who has been your customer in a call.",
    none: null,
    people: [{ key: "k1", name: "Ben (last call Nov 20, 2026)" }],
    labels: { person: "For", start: "Start (Europe/Berlin)", length: "Length", keep: "Keep this time", remove: "Remove" },
    lengths: [choice(15, "15 minutes"), choice(60, "1 hour")],
    lengthStart: 15,
    listTitle: "Times you are keeping",
    list: [{ id: "t1", words: "Thu, Dec 24, 2026, 9:00 AM, 15 minutes, for Ben" }],
  },
  choices: {
    title: "Your choices",
    zone: { label: "Calendar time zone", hint: "Changing this moves your future open times.", saved: "Europe/Berlin", zones: ["UTC", "Europe/Berlin"], common: [{ zone: "America/New_York", name: "Eastern Time (New York, Toronto)" }, { zone: "Europe/Berlin", name: "Central Europe (Paris, Berlin, Madrid, Rome)" }] },
    lengths: { label: "Call lengths you offer", shortestLabel: "Shortest call", longestLabel: "Longest call", hint: "A customer picks any length.", choices: [choice(15, "15 minutes"), choice(60, "1 hour")], shortest: 15, longest: 60 },
    notice: { label: "Shortest notice", hint: "How close to its start a time can still be asked for.", choices: [choice(10, "10 minutes"), choice(1440, "1 day")], saved: 10 },
    horizon: { label: "How far ahead", choices: [choice(4, "4 weeks")], saved: 4 },
    break: { label: "Break after each call", hint: "With a short break…", choices: [choice(5, "5 minutes")], saved: 5 },
    save: "Save",
  },
};
const cut: AppCalendarCut = {
  title: "Fewer hours",
  change: "The change: Monday, 9:00 AM to 10:00 AM is removed.",
  lines: ["Your members need 2 hours a month."],
  plain: false,
  heading: "Choose for each member",
  intro: "Everyone still fits.",
  none: null,
  members: [
    { membershipId: "m1", words: "Ben: 2 hours a month", notes: [], keep: "Keep", less: { label: "Offer less time:", tail: "a month, at their price", choices: [choice(30, "30 minutes"), choice(60, "1 hour"), choice(90, "1 hour 30 minutes")], start: 90 }, pause: "Pause after this month", suggested: "keep" },
    { membershipId: "m2", words: "Cleo: 30 minutes a month", notes: ["Their payment is still open."], keep: "Keep", less: null, pause: "Pause now", suggested: "pause" },
  ],
  after: ["A member you pause is told by email."],
  mark: "abc",
  save: "Save the new hours and these choices",
  cancel: "Do not change anything",
};

describe("the calendar's answer, as the app checks it before it shows it", () => {
  it("a whole answer is taken", () => {
    expect(isCalendar(calendar)).toBe(true);
    expect(isCalendar({ ...calendar, paused: "Your account is paused.", own: { title: "Taken", words: "…", list: [{ bookingId: "b1", words: "Mon to Tue" }] }, hours: { ...calendar.hours, membersTick: { label: "Members only", hint: "…" } } })).toBe(true);
  });

  it("a broken one is not", () => {
    for (const broken of [
      null,
      {},
      { ...calendar, title: 3 },
      { ...calendar, hours: { ...calendar.hours, days: ["Monday"] } },
      { ...calendar, hours: { ...calendar.hours, list: [{ ...calendar.hours.list[0], weekday: "1" }] } },
      { ...calendar, hours: { ...calendar.hours, labels: { ...calendar.hours.labels, remove: undefined } } },
      { ...calendar, off: { ...calendar.off, list: [{ id: 1, words: "x" }] } },
      { ...calendar, own: { title: "x" } },
      { ...calendar, grid: undefined },
      { ...calendar, grid: { ...calendar.grid, today: 7 } },
      { ...calendar, grid: { ...calendar.grid, weekly: [{ ...calendar.grid.weekly[0], startMinute: "1080" }] } },
      { ...calendar, grid: { ...calendar.grid, dates: [{ day: "2026-12-14", hours: null }] } },
      { ...calendar, grid: { ...calendar.grid, off: [{ startsAt: "2026-12-24T08:00:00.000Z" }] } },
      { ...calendar, kept: undefined },
      { ...calendar, kept: { ...calendar.kept, people: [{ key: 1, name: "Ben" }] } },
      { ...calendar, kept: { ...calendar.kept, list: [{ id: "t1" }] } },
      { ...calendar, choices: { ...calendar.choices, break: { ...calendar.choices.break, saved: "5" } } },
      { ...calendar, choices: { ...calendar.choices, zone: { ...calendar.choices.zone, zones: [1] } } },
      { ...calendar, choices: { ...calendar.choices, zone: { ...calendar.choices.zone, common: [{ zone: "UTC", name: "" }] } } },
      { ...calendar, choices: { ...calendar.choices, lengths: { ...calendar.choices.lengths, choices: [{ value: "15", words: "15 minutes" }] } } },
    ])
      expect(isCalendar(broken)).toBe(false);
  });

  it("the calendar for a kept time is taken when it is whole, is not needed (an older server), and a broken one is not taken (plans/97)", () => {
    const week = {
      timeZone: "Europe/Berlin",
      today: "2026-12-07",
      taken: [{ startsAt: "2026-12-10T14:00:00.000Z", endsAt: "2026-12-10T14:35:00.000Z" }],
      earliest: "2026-12-08T22:00:00.000Z",
      latest: "2027-03-07T14:00:00.000Z",
      breakMinutes: 5,
      how: "Tap a time on the calendar.",
      keys: { taken: "You are taken", shut: "Too soon, or too far ahead", block: "The time you are choosing" },
      hints: { taken: "You are already taken at that time.", tooSoon: null, tooFar: "A time can be kept up to 90 days ahead." },
      noCard: "Nothing can be shown about this person right now.",
    };
    expect(isCalendar({ ...calendar, kept: { ...calendar.kept, week } })).toBe(true);
    expect(isCalendar({ ...calendar, kept: { ...calendar.kept, week: { ...week, hints: { ...week.hints, tooSoon: "That is too soon." } } } })).toBe(true);
    expect(isCalendar(calendar)).toBe(true);
    for (const broken of [{ ...week, earliest: undefined }, { ...week, taken: [{ startsAt: "x" }] }, { ...week, keys: {} }, { ...week, hints: { taken: "x" } }, { ...week, breakMinutes: "5" }, null]) {
      expect(isCalendar({ ...calendar, kept: { ...calendar.kept, week: broken } })).toBe(false);
    }
  });

  it("the calendar of \"Propose another time\": taken whole and for the form's own time zone, and not otherwise (plans/102)", () => {
    const week = {
      timeZone: "Europe/Berlin",
      today: "2026-12-08",
      taken: [{ startsAt: "2026-12-10T14:00:00.000Z", endsAt: "2026-12-10T14:35:00.000Z" }],
      earliest: "2026-12-08T22:00:00.000Z",
      latest: "2027-03-08T14:00:00.000Z",
      breakMinutes: 5,
      how: "Tap a time on the calendar.",
      keys: { taken: "You are taken", shut: "Too soon, or too far ahead", block: "The time you are choosing" },
      hints: { taken: "You are already taken at that time.", tooSoon: null, tooFar: "A time can be kept up to 90 days ahead." },
      noCard: "Nothing can be shown about this person right now.",
    };
    const answer = { week, minutes: 30, lengthWords: "30 minutes", askedFor: "2026-12-09T18:00:00.000Z", asked: [{ startsAt: "2026-12-09T18:00:00.000Z", endsAt: "2026-12-09T18:30:00.000Z" }], askedKey: "Asked for, not answered yet" };
    expect(proposeWeekOf(answer, "Europe/Berlin")).toEqual(answer);
    expect(proposeWeekOf({ ...answer, asked: [] }, "Europe/Berlin")?.asked).toEqual([]);
    // Her calendar has another time zone than the form names: a time chosen on it would be read as another hour.
    expect(proposeWeekOf(answer, "America/New_York")).toBeNull();
    for (const broken of [{ ...answer, week: { ...week, taken: [{ startsAt: "x" }] } }, { ...answer, week: null }, { ...answer, minutes: "30" }, { ...answer, minutes: 0 }, { ...answer, lengthWords: undefined }, { ...answer, askedFor: null }, { ...answer, asked: [{ startsAt: "x" }] }, { ...answer, asked: null }, { ...answer, askedKey: 5 }, null, "week"]) {
      expect(proposeWeekOf(broken, "Europe/Berlin")).toBeNull();
    }
  });

  it("the card of the person chosen: a card, nothing to show, or an answer that cannot be read (plans/97)", () => {
    const card = { name: "Ben", photoId: null, line: "2 calls with you · last call Dec 2, 2026", rating: null, ratingWords: "Rating: New", idConfirmed: true, note: { title: "About Ben", hint: "Your private notes. Only you can see them.", text: "Likes sourdough." } };
    expect(keepCardOf({ card })).toEqual(card);
    expect(keepCardOf({ card: { ...card, rating: { average: 4.8, count: 21 }, ratingWords: null, note: null } })?.rating).toEqual({ average: 4.8, count: 21 });
    expect(keepCardOf({ card: null })).toBeNull();
    for (const broken of [null, "card", {}, { card: { ...card, name: undefined } }, { card: { ...card, idConfirmed: "yes" } }, { card: { ...card, rating: { average: "5" } } }, { card: { ...card, note: { title: "About Ben" } } }]) expect(keepCardOf(broken)).toBeUndefined();
  });

  it("her hours are read as the calendar's rules read them, and named so that a save is noticed", () => {
    expect(savedHoursOf(calendar.grid)).toEqual({ weekly: calendar.grid.weekly, dates: { "2026-12-14": [] } });
    // The same hours sent again are the same thing; other hours are not; time off is no part of it.
    expect(hoursStamp({ ...calendar.grid, off: [] })).toBe(hoursStamp(calendar.grid));
    expect(hoursStamp({ ...calendar.grid, dates: [] })).not.toBe(hoursStamp(calendar.grid));
    expect(hoursStamp(undefined)).toBe("");
  });

  it("a step's answer is a sentence, the step for a cut, or nothing that can be read", () => {
    expect(doneOf({ said: "Those hours were added." })).toEqual({ said: "Those hours were added." });
    expect(doneOf({ ask: cut })).toEqual({ ask: cut });
    for (const broken of [null, {}, { said: 3 }, { ask: { ...cut, mark: undefined } }, { ask: { ...cut, members: [{ ...cut.members[0], suggested: "forget" }] } }, { ask: { ...cut, members: [{ ...cut.members[0], less: { ...cut.members[0].less, choices: [] } }] } }]) expect(doneOf(broken)).toBeNull();
  });
});

describe("times are taken as the hands stand, whatever zone the phone is in", () => {
  it("a time of day goes to the chooser and comes back unchanged", () => {
    for (const clock of ["00:00", "09:05", "18:00", "23:59"]) expect(clockOf(clockDate(clock))).toBe(clock);
    expect(clockOf(clockDate(""))).toBe("09:00");
    expect(clockOf(clockDate("25:99"))).toBe("09:00");
    // The chooser works in UTC: these are the hands of that clock, not of the phone's.
    expect(clockDate("18:30").toISOString()).toBe("2000-01-01T18:30:00.000Z");
  });

  it("a day and time goes to the chooser and comes back unchanged", () => {
    for (const stamp of ["2026-12-24T09:00", "2027-03-28T02:30", "2028-02-29T23:55"]) expect(stampOf(stampDate(stamp))).toBe(stamp);
    expect(stampDate("2026-12-24T09:00").toISOString()).toBe("2026-12-24T09:00:00.000Z");
  });

  it("with nothing chosen the chooser starts tomorrow at nine, by the phone's own date", () => {
    // 30 November, late in the evening on the phone.
    expect(stampOf(stampDate("", new Date(2026, 10, 30, 23, 30)))).toBe("2026-12-01T09:00");
  });

  it("a day chosen first and a time after it are put together as they stand", () => {
    expect(stampOf(dayWithClock(stampDate("2026-12-24T00:00"), clockDate("17:45")))).toBe("2026-12-24T17:45");
  });

  it("is written out for a person to read", () => {
    expect(stampWords("2026-12-24T09:00")).toBe("Thu, Dec 24, 2026, 9:00 AM");
    expect([clockRead("00:00"), clockRead("12:05"), clockRead("15:00"), clockRead("")]).toEqual(["12:00 AM", "12:05 PM", "3:00 PM", ""]);
    expect(stampWords("")).toBe("");
    // A day alone, for a note with a date: its words, and nothing for what is no day.
    expect(dayRead("2026-12-12")).toBe("Sat, Dec 12, 2026");
    expect(dayRead("2026-12-12T09:00")).toBe("");
    expect(dayRead("")).toBe("");
  });
});

describe("what the calendar screen sends", () => {
  it("the step for a cut starts with the server's suggestions, and sends her choices with its mark", () => {
    const picks = startPicks(cut);
    expect(picks).toEqual({ m1: { choice: "keep", minutes: 90 }, m2: { choice: "pause", minutes: null } });
    expect(cutBody(cut, picks)).toEqual({ mark: "abc", members: [{ membershipId: "m1", choice: "keep" }, { membershipId: "m2", choice: "pause" }] });
    expect(cutBody(cut, { ...picks, m1: { choice: "less", minutes: 60 } }).members[0]).toEqual({ membershipId: "m1", choice: "less", minutes: 60 });
    // A member with no pick is left out, so that the server says a choice is missing.
    expect(cutBody(cut, { m1: picks.m1 }).members).toEqual([{ membershipId: "m1", choice: "keep" }]);
  });

  it("her choices start as the server says they stand", () => {
    expect(choicesOf(calendar)).toEqual({ timeZone: "Europe/Berlin", shortest: 15, longest: 60, noticeMinutes: 10, horizonWeeks: 4, breakMinutes: 5 });
    expect(wordsOf(calendar.choices.lengths.choices, 60)).toBe("1 hour");
    expect(wordsOf(calendar.choices.lengths.choices, 45)).toBe("45");
  });
});
