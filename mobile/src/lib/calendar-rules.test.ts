import type { AppCalendar, AppCalendarCut } from "../../../src/lib/app-door/types";
import { LENGTH_WORDS, lengthSaid } from "../../../src/lib/home/length-words";
import { choicesOf, choicesWithLengths, clockDate, clockOf, clockRead, cutBody, datesBody, dayRead, dayWithClock, doneOf, hoursStamp, isCalendar, keepCardOf, proposeScreenOf, proposeWeekOf, savedHoursOf, stampDate, startNotes, stampOf, stampWords, startPicks, wordsOf, lengthOf, lengthPriceWords, lengthRowsOf, lengthsToSend, minutesTyped } from "./calendar-rules";

const choice = (value: number, words: string) => ({ value, words });
const calendar: AppCalendar = {
  paused: null,
  title: "Available hours",
  intro: "People can ask you for a call in the hours you set here.",
  hours: {
    title: "My weekly hours",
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
    membersLocked: null,
  },
  own: null,
  kept: {
    title: "A time set aside for one person",
    words: "",
    none: null,
    people: [{ key: "k1", name: "Ben (last call Nov 20, 2026)" }],
    labels: { person: "For", start: "Start (Europe/Berlin)", length: "Length", keep: "Keep this time", remove: "Remove" },
    lengths: [choice(15, "15 minutes"), choice(60, "1 hour")],
    lengthStart: 15,
    listTitle: "Times I am keeping",
    list: [{ id: "t1", words: "Thu, Dec 24, 2026, 9:00 AM, 15 minutes, for Ben" }],
  },
  choices: {
    title: "My choices",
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

describe("her call lengths, typed (plans/146-three-typed-call-lengths.md)", () => {
  const typed = { ...calendar, choices: { ...calendar.choices, lengths: { ...calendar.choices.lengths, offered: [15, 30, 60], most: 3, min: 5, max: 360, pricePer15Cents: 2500, minutesLabel: "Minutes", priceLabel: "Price", add: "Add length", remove: "Remove this length" } } };

  it("a server that sends her lengths for typing sends every part of them, or the answer is not taken", () => {
    expect(isCalendar(typed)).toBe(true);
    expect(isCalendar({ ...typed, choices: { ...typed.choices, lengths: { ...typed.choices.lengths, pricePer15Cents: null } } })).toBe(true);
    for (const [key, value] of [["offered", ["15"]], ["most", "3"], ["min", undefined], ["max", null], ["pricePer15Cents", "2500"], ["minutesLabel", undefined], ["add", 3]] as const) {
      expect([key, isCalendar({ ...typed, choices: { ...typed.choices, lengths: { ...typed.choices.lengths, [key]: value } } })]).toEqual([key, false]);
    }
    // The grey sentences under the headings are sent empty since 18 December 2026: the answer is still taken.
    expect(isCalendar({ ...typed, own: null, choices: { ...typed.choices, zone: { ...typed.choices.zone, hint: "" }, notice: { ...typed.choices.notice, hint: "" }, break: { ...typed.choices.break, hint: "" } } })).toBe(true);
    // The word beside each box, "minutes" (plans/194, part 3): taken when it is a word, and a server from before it sends none.
    expect(isCalendar({ ...typed, choices: { ...typed.choices, lengths: { ...typed.choices.lengths, minutesWord: "minutes" } } })).toBe(true);
    expect(isCalendar({ ...typed, choices: { ...typed.choices, lengths: { ...typed.choices.lengths, minutesWord: 15 } } })).toBe(false);
    // A server from before sends none of them: the two lists are shown.
    expect(isCalendar(calendar)).toBe(true);
    expect(lengthRowsOf(calendar as never)).toBeNull();
    expect(lengthRowsOf(typed as never)).toEqual(["15", "30", "60"]);
  });

  it("a box holds digits only; an empty box is no length; what is sent is the numbers as typed", () => {
    expect(minutesTyped("1a3 5")).toBe("135");
    expect(minutesTyped("12.5")).toBe("125");
    expect(minutesTyped("4000")).toBe("400");
    expect(lengthsToSend(["60", "", "16"])).toEqual([60, 16]);
    expect(lengthsToSend(["", ""])).toEqual([]);
    // Save sends her lengths without the two old ends: a server from before typed lengths refuses that form, where with the ends it would save the old range.
    expect(choicesWithLengths(choicesOf(typed as never), ["16", "135"])).toEqual({ timeZone: "Europe/Berlin", noticeMinutes: 10, horizonWeeks: typed.choices.horizon.saved, breakMinutes: typed.choices.break.saved, lengths: [16, 135] });
  });

  it("a price stands beside a number the server would take, and beside no other", () => {
    const limits = { min: 5, max: 360 };
    expect([lengthOf("5", limits), lengthOf("16", limits), lengthOf("360", limits)]).toEqual([5, 16, 360]);
    expect([lengthOf("", limits), lengthOf("4", limits), lengthOf("361", limits), lengthOf("0", limits)]).toEqual([null, null, null, null]);
  });

  it("the price beside a length is the server's: her price for 15 minutes times the length, to the nearest cent", () => {
    // The same amounts as `bookedTotalCents` gives (src/lib/payments/pricing.test.ts): $25.00 per 15 minutes.
    expect([15, 30, 60, 135].map((minutes) => lengthPriceWords(2500, minutes))).toEqual(["$25.00", "$50.00", "$100.00", "$225.00"]);
    expect([16, 20, 25, 5].map((minutes) => lengthPriceWords(2500, minutes))).toEqual(["$26.67", "$33.33", "$41.67", "$8.33"]);
    // $1.00 per 15 minutes: 7 minutes is 46.67 cents, 8 minutes 53.33.
    expect([5, 7, 8].map((minutes) => lengthPriceWords(100, minutes))).toEqual(["$0.33", "$0.47", "$0.53"]);
    expect(lengthPriceWords(250_000, 360)).toBe("$60,000.00");
    // In the money of her price (plans/182, part 5); a server from before it names none, and the amounts are US dollars.
    expect(lengthPriceWords(2500, 30, "aud")).toBe("A$50.00");
    expect(lengthPriceWords(2500, 30, undefined)).toBe("$50.00");
  });

  it("from an hour on a length is said in words under its box", () => {
    expect([60, 61, 90, 120, 135, 360].map((minutes) => lengthSaid(LENGTH_WORDS, minutes, "en"))).toEqual(["1 hour", "1 hour 1 minute", "1 hour 30 minutes", "2 hours", "2 hours 15 minutes", "6 hours"]);
  });
});

describe("the calendar's answer, as the app checks it before it shows it", () => {
  const week = {
    timeZone: "Europe/Berlin",
    today: "2026-12-07",
    taken: [{ startsAt: "2026-12-10T14:00:00.000Z", endsAt: "2026-12-10T14:35:00.000Z" }],
    earliest: "2026-12-08T22:00:00.000Z",
    latest: "2027-03-07T14:00:00.000Z",
    breakMinutes: 5,
    how: "Tap a time on the calendar.",
    keys: { taken: "Busy", shut: "Too soon, or too far ahead", block: "The time you are choosing" },
    hints: { taken: "You are already taken at that time.", tooSoon: null, tooFar: "A time can be kept up to 90 days ahead." },
    noCard: "Nothing can be shown about this person right now.",
  };

  it("a whole answer is taken", () => {
    expect(isCalendar(calendar)).toBe(true);
    expect(isCalendar({ ...calendar, paused: "Your account is paused.", own: { title: "Taken", words: "…", list: [{ bookingId: "b1", words: "Mon to Tue" }] }, hours: { ...calendar.hours, membersTick: { label: "Members only", hint: "…" } } })).toBe(true);
  });

  it("the people who wait, when the server sends them (plans/162, part 2)", () => {
    const withGrid = (more: object) => ({ ...calendar, grid: { ...calendar.grid, ...more } });
    // An older server sends neither; a newer one both.
    expect(isCalendar(withGrid({ waiting: {} }))).toBe(true);
    const withWeek = (more: object) => ({ ...calendar, kept: { ...calendar.kept, week }, grid: { ...calendar.grid, ...more } });
    expect(isCalendar(withWeek({ waiting: { "38": 3, "0": 1, "167": 2 }, booking: { now: "2026-12-22T20:00:00.000Z", noticeMinutes: 10, horizonWeeks: 4 } }))).toBe(true);
    // An older server with numbers and nothing to work them out with: taken, and the app lets no number stand out.
    expect(isCalendar(withGrid({ waiting: { "38": 3 } }))).toBe(true);
    // A stretch the calendar could not draw (no moment, or an end before its start) is not taken, in what she is taken for.
    for (const stretch of [{ startsAt: "soon", endsAt: "later" }, { startsAt: "2026-12-10T14:00:00.000Z", endsAt: "2026-12-10T13:00:00.000Z" }]) {
      expect(isCalendar({ ...calendar, kept: { ...calendar.kept, week: { ...week, taken: [stretch] } } })).toBe(false);
    }
    // The numbers that stand out need what she is taken for: the one without the other is not taken.
    expect(isCalendar(withGrid({ waiting: { "38": 3 }, booking: { now: "2026-12-22T20:00:00.000Z", noticeMinutes: 10, horizonWeeks: 4 } }))).toBe(false);
    for (const waiting of [null, [3], { "168": 1 }, { "-1": 1 }, { "3.5": 1 }, { Tuesday: 1 }, { "38": 0 }, { "38": 1.5 }, { "38": "3" }]) expect([JSON.stringify(waiting), isCalendar(withGrid({ waiting }))]).toEqual([JSON.stringify(waiting), false]);
    const booking = { now: "2026-12-22T20:00:00.000Z", noticeMinutes: 10, horizonWeeks: 4 };
    for (const broken of [null, { ...booking, now: "soon" }, { ...booking, now: 5 }, { ...booking, noticeMinutes: -1 }, { ...booking, noticeMinutes: "10" }, { ...booking, horizonWeeks: 0 }, { ...booking, horizonWeeks: 2.5 }, { ...booking, now: "2026-12-22T20:00:00" }, { ...booking, noticeMinutes: 0 }, { ...booking, noticeMinutes: 1e12 }, { ...booking, horizonWeeks: 1e9 }]) expect([JSON.stringify(broken), isCalendar(withWeek({ booking: broken }))]).toEqual([JSON.stringify(broken), false]);
  });

  it("a broken one is not", () => {
    for (const broken of [
      null,
      {},
      { ...calendar, title: 3 },
      { ...calendar, hours: { ...calendar.hours, days: ["Monday"] } },
      { ...calendar, hours: { ...calendar.hours, list: [{ ...calendar.hours.list[0], weekday: "1" }] } },
      { ...calendar, hours: { ...calendar.hours, labels: { ...calendar.hours.labels, remove: undefined } } },
      { ...calendar, own: { title: "x" } },
      { ...calendar, grid: undefined },
      { ...calendar, grid: { ...calendar.grid, today: 7 } },
      { ...calendar, grid: { ...calendar.grid, weekly: [{ ...calendar.grid.weekly[0], startMinute: "1080" }] } },
      { ...calendar, grid: { ...calendar.grid, dates: [{ day: "2026-12-14", hours: null }] } },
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
      keys: { taken: "Busy", shut: "Too soon, or too far ahead", block: "The time you are choosing" },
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

    // The same answer for the screen of "Propose another time" (plans/156): with what the screen shows around the calendar.
    const one = { start: "Day and time (Europe/Berlin)", zone: "Europe/Berlin", send: "Propose this time", hint: "They are told." };
    const screen = { title: "Propose another time to Maya", asked: "Asked for ", invite: false, one, note: { label: "Add a note (optional)", max: 300 } };
    expect(proposeScreenOf({ ...answer, screen })?.screen.title).toBe("Propose another time to Maya");
    expect(proposeScreenOf({ ...answer, screen: { ...screen, invite: true, one: null } })?.screen.invite).toBe(true);
    // What follows the time that was asked for, in a language that puts it first (plans/171, piece 3o): a text, or left out.
    expect(proposeScreenOf({ ...answer, screen: { ...screen, asked: "", askedAfter: " angefragt" } })?.screen.askedAfter).toBe(" angefragt");
    expect(proposeScreenOf({ ...answer, screen: { ...screen, askedAfter: 1 } })).toBeNull();
    // A server from before the screen, a one-time form on another clock than the calendar's, an invitation with a one-time form, a field with no room.
    for (const broken of [answer, { ...answer, screen: { ...screen, one: { ...one, zone: "America/New_York" } } }, { ...answer, screen: { ...screen, invite: true } }, { ...answer, screen: { ...screen, note: { label: "x", max: 0 } } }, { ...answer, screen: { ...screen, title: 1 } }, { ...answer, week: null, screen }]) {
      expect(proposeScreenOf(broken)).toBeNull();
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
    // The same hours sent again are the same thing; other hours are not; what is locked is no part of it.
    expect(hoursStamp({ ...calendar.grid, membersLocked: "x" })).toBe(hoursStamp(calendar.grid));
    // (A server from before plans/190 still sends her time off: the answer is taken, and the part is not read.)
    expect(isCalendar({ ...calendar, grid: { ...calendar.grid, off: [] }, off: { title: "Time off", words: "", list: [], labels: { from: "From", to: "To", add: "Add time off", remove: "Remove" } } })).toBe(true);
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
    expect(stampWords("2026-12-24T09:00", "en")).toBe("Thu, Dec 24, 2026, 9:00 AM");
    expect([clockRead("00:00", "en"), clockRead("12:05", "en"), clockRead("15:00", "en"), clockRead("", "en")]).toEqual(["12:00 AM", "12:05 PM", "3:00 PM", ""]);
    expect(stampWords("", "en")).toBe("");
    // A day alone, for a note with a date: its words, and nothing for what is no day.
    expect(dayRead("2026-12-12", "en")).toBe("Sat, Dec 12, 2026");
    expect(dayRead("2026-12-12T09:00", "en")).toBe("");
    expect(dayRead("", "en")).toBe("");
    // Another language writes the day and the time its own way (plans/171, part 2, rule 7).
    expect(clockRead("15:00", "de")).toBe("15:00");
    expect(dayRead("2026-12-12", "de")).toBe(new Intl.DateTimeFormat("de", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date("2026-12-12T12:00:00Z")));
    expect(stampWords("2026-12-24T09:00", "de")).toBe(`${dayRead("2026-12-24", "de")}, ${clockRead("09:00", "de")}`);
    expect(stampWords("2026-12-24T09:00", "de")).toContain("Dez");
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

  it("the step for dates she took off is read with its mark and its message field, and sends keep or pause with what she wrote", () => {
    // (plans/191, rule 2.) No smaller time, no sentence under the heading.
    const dates = { ...cut, kind: "dates", intro: "", after: [], message: { label: "Message", most: 300 }, members: cut.members.map((one) => ({ ...one, less: null })) };
    const read = doneOf({ ask: dates });
    expect(read).toEqual({ ask: dates });
    for (const broken of [{ ...dates, kind: "other" }, { ...dates, message: { label: "Message" } }, { ...dates, message: { most: 300 } }]) expect(doneOf({ ask: broken })).toBeNull();
    if (!read || !("ask" in read)) throw new Error("not read");
    const picks = startPicks(read.ask);
    // Each member she pauses has their own message; what she typed for one she keeps is not sent.
    expect(datesBody(read.ask, picks, { m1: "Not sent.", m2: "Back in February." })).toEqual({ mark: "abc", members: [{ membershipId: "m1", choice: "keep" }, { membershipId: "m2", choice: "pause", note: "Back in February." }] });
    expect(datesBody(read.ask, picks, {}).members[1]).toEqual({ membershipId: "m2", choice: "pause", note: "" });
    expect(datesBody(read.ask, { m1: picks.m1 }, {}).members).toEqual([{ membershipId: "m1", choice: "keep" }]);
    // A member she chose before: their field starts on what she wrote then.
    const before = { ...dates, members: dates.members.map((one, index) => (index === 1 ? { ...one, wrote: "Back on January 18." } : one)) };
    const again = doneOf({ ask: before });
    if (!again || !("ask" in again)) throw new Error("not read");
    expect(startNotes(again.ask)).toEqual({ m2: "Back on January 18." });
    expect(startNotes(read.ask)).toEqual({});
    expect(doneOf({ ask: { ...dates, members: dates.members.map((one) => ({ ...one, wrote: 5 })) } })).toBeNull();
  });

  it("her choices start as the server says they stand", () => {
    expect(choicesOf(calendar)).toEqual({ timeZone: "Europe/Berlin", shortest: 15, longest: 60, noticeMinutes: 10, horizonWeeks: 4, breakMinutes: 5 });
    expect(wordsOf(calendar.choices.lengths.choices, 60)).toBe("1 hour");
    expect(wordsOf(calendar.choices.lengths.choices, 45)).toBe("45");
  });
});
