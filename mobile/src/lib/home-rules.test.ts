import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AppAsk, AppCall, AppDayNote, AppHome, AppKeptBlock, AppOwnAsk } from "../../../src/lib/app-door/types";
import { addressShown, calendarView, clockAlone, clockWords, datesOf, isHome, isReminderPeople, lengthOf, localSpan, localTime, memberTimeRow, memberTimeTitle, placeOf, ratingWords, rowsInOrder, starsWords, startLine, shortDay, dateOnly, shortMoment } from "./home-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { HOME_WORDS } from "../../../src/lib/home/home-words";
import { SMALL_WORDS } from "../../../src/lib/home/small-words";
import { translated } from "../../../src/lib/home/translated";
import { dateLocaleFor, dateLocaleIs, dateLocaleNow } from "./date-locale";

// An amount in US dollars as the totals carry it since plans/182, part 12: one sum, and none for nothing.
const usd = (cents: number) => (cents === 0 ? [] : [{ currency: "usd", cents }]);

const call = (id: string, startsAt: string, minutes: number, more: Partial<AppCall> = {}): AppCall => ({
  id,
  startsAt,
  endsAt: new Date(Date.parse(startsAt) + minutes * 60_000).toISOString(),
  minutes,
  name: "Ada Lovelace",
  photoId: null,
  hosting: false,
  open: false,
  finished: false,
  payment: "$40.00, charged after the call",
  ...more,
});

const home: AppHome = {
  serverNow: "2026-11-20T18:00:00.000Z",
  firstName: "Ada",
  hosting: null,
  calls: [],
  next: null,
  noCall: "You have no call coming up. Find a host to ask for one.",
  calendar: { shown: false, day: null, asks: [], own: [], notes: [], kept: [], cut: false, most: 500, allTimeCents: 0 },
  toAnswer: { count: 0, times: 0, shown: [] },
  memberTime: [],
  followed: { total: 0, hosts: [] },
  suggested: null,
  dispute: null,
  takeCalls: true,
  refreshSeconds: 60,
};

describe("the server's answer for the home page", () => {
  it("is taken when it has what the screen reads", () => {
    expect(isHome(home)).toBe(true);
    // "All time" over the calendar (plans/95): a server from before that plan does not send it, and that is still the home page.
    const { allTimeCents: _left, ...olderCalendar } = home.calendar;
    expect(isHome({ ...home, calendar: olderCalendar })).toBe(true);
    expect(isHome({ ...home, calendar: { ...home.calendar, allTimeCents: 124000 } })).toBe(true);
    expect(isHome({ ...home, calendar: { ...home.calendar, allTimeCents: "124000" } })).toBe(false);
    expect(isHome({ ...home, calls: [{ ...call("c1", "2026-11-20T20:00:00.000Z", 30), hosting: true, scheduled: { cents: 950 } }] })).toBe(true);
    expect(isHome({ ...home, calls: [{ ...call("c1", "2026-11-20T20:00:00.000Z", 30), hosting: true, scheduled: { cents: -1 } }] })).toBe(false);
    // plans/182, part 12: the money of a call's cents, "All time" already written, and the money of her price today. Each is left out for US dollars, and by an older server.
    expect(isHome({ ...home, calendar: { ...home.calendar, allTimeCents: 8000, allTimeText: "$80.00 + A$40.00", currency: "aud" }, calls: [{ ...call("c1", "2026-11-20T20:00:00.000Z", 30), hosting: true, finished: true, earned: { text: "A$40.00", cents: 4000, soFar: false, currency: "aud" }, scheduled: { cents: 950, currency: "aud" } }] })).toBe(true);
    expect(isHome({ ...home, calendar: { ...home.calendar, allTimeText: "" } })).toBe(false);
    expect(isHome({ ...home, calendar: { ...home.calendar, allTimeText: 8000 } })).toBe(false);
    expect(isHome({ ...home, calendar: { ...home.calendar, currency: 1 } })).toBe(false);
    expect(isHome({ ...home, calls: [{ ...call("c1", "2026-11-20T20:00:00.000Z", 30), hosting: true, scheduled: { cents: 950, currency: 36 } }] })).toBe(false);
    expect(isHome({ ...home, calls: [{ ...call("c1", "2026-11-20T20:00:00.000Z", 30), hosting: true, finished: true, earned: { text: "A$40.00", cents: 4000, soFar: false, currency: "" } }] })).toBe(false);
    // What a finished call earned its host: from a server before plans/171, piece 3s without the row's sentence, since then with it.
    const earned = { text: "$37.74", cents: 3774, soFar: false };
    expect(isHome({ ...home, calls: [call("c1", "2026-11-20T17:00:00.000Z", 30, { hosting: true, finished: true, earned })] })).toBe(true);
    expect(isHome({ ...home, calls: [call("c1", "2026-11-20T17:00:00.000Z", 30, { hosting: true, finished: true, earned: { ...earned, line: "You earned $37.74" } })] })).toBe(true);
    for (const line of ["", null, 3774, ["You earned $37.74"]]) expect(isHome({ ...home, calls: [{ ...call("c1", "2026-11-20T17:00:00.000Z", 30, { hosting: true, finished: true }), earned: { ...earned, line } }] })).toBe(false);
    expect(isHome({ ...home, calls: [call("c1", "2026-11-20T20:00:00.000Z", 30)], next: { id: "c1", opensAt: "2026-11-20T19:50:00.000Z", notPaid: false, urgent: false }, noCall: null })).toBe(true);
    // "We talked 7 times" (plans/164): the first call's start, her own photo, the customer's mark and her latest note.
    const about = { words: "", idConfirmed: true, member: false, callsBefore: 2, lastCallAt: "2026-11-01T20:00:00.000Z", note: null };
    expect(isHome({ ...home, calls: [call("c1", "2026-11-20T20:00:00.000Z", 30, { hosting: true, about: { ...about, firstCallAt: "2026-03-01T20:00:00.000Z", ownPhotoId: "p1", person: "mark", latestNote: { text: "Knee is better.", callAt: "2026-11-01T20:00:00.000Z" } } })] })).toBe(true);
    expect(isHome({ ...home, calls: [call("c1", "2026-11-20T20:00:00.000Z", 30, { hosting: true, about: { ...about, firstCallAt: null, ownPhotoId: null, person: null, latestNote: null } })] })).toBe(true);
    expect(isHome({ ...home, calls: [call("c1", "2026-11-20T20:00:00.000Z", 30, { hosting: true, about: { ...about, latestNote: { text: "", callAt: null } } })] })).toBe(false);
    expect(isHome({ ...home, calls: [call("c1", "2026-11-20T20:00:00.000Z", 30, { hosting: true, about: { ...about, latestNote: { text: "x", callAt: "lately" } } })] })).toBe(false);
    // The four come together, and a day is a day.
    expect(isHome({ ...home, calls: [call("c1", "2026-11-20T20:00:00.000Z", 30, { hosting: true, about: { ...about, latestNote: null } })] })).toBe(false);
    expect(isHome({ ...home, calls: [call("c1", "2026-11-20T20:00:00.000Z", 30, { hosting: true, about: { ...about, firstCallAt: "lately", ownPhotoId: null, person: null, latestNote: null } })] })).toBe(false);
    expect(
      isHome({
        ...home,
        hosting: { page: "ada", shareUrl: "https://connect.example/@ada", visits: ["Last 7 days: 42 visits to your page · 3 call requests", "Visits are an estimate."], followers: "5 followers" },
        calls: [call("c1", "2026-11-20T20:00:00.000Z", 30, { hosting: true, about: { words: "", idConfirmed: true, member: false, callsBefore: 2, lastCallAt: "2026-11-01T20:00:00.000Z", note: null } })],
        calendar: { shown: true, day: "2026-11-20", asks: [{ startsAt: "2026-11-21T20:00:00.000Z", endsAt: "2026-11-21T20:30:00.000Z", count: 2 }], own: [{ id: "b2", name: "Maya", startsAt: "2026-11-22T20:00:00.000Z", endsAt: "2026-11-22T20:30:00.000Z", words: "waiting for the host's answer" }], notes: [{ id: "n1", day: "2026-11-21", name: "Sam Lee", text: "Exam today.", key: "mark-of-sam" }], kept: [{ id: "k1", name: "Ben", startsAt: "2026-11-22T18:00:00.000Z", endsAt: "2026-11-22T18:30:00.000Z" }], cut: false, most: 500 },
        memberTime: [{ name: "Maya", handle: "maya", left: "45 minutes left", until: "2026-12-14T20:00:00.000Z", book: true }],
        toAnswer: { count: 1, times: 1, shown: [{ id: "b1", startsAt: "2026-11-21T20:00:00.000Z", endsAt: "2026-11-21T20:30:00.000Z", minutes: 30, price: "free", name: "Ben", respondBy: null, callsBefore: 2, lastCallAt: "2026-11-01T20:00:00.000Z" }] },
        // With her week bars (plans/154), with none, and from a server that sends no `week` at all.
        followed: { total: 3, hosts: [{ name: "Maya", handle: null, available: false, photoId: null }, { name: "Ava", handle: "ava", available: false, photoId: null, week: { label: "Open times: Thu", days: [{ letter: "S", open: false }, { letter: "M", open: true }] } }, { name: "Leo", handle: "leo", available: true, photoId: null, week: null }] },
        suggested: { day: "2026-11-20", made: true, shownFirst: 3, why: "…", hosts: [{ place: 1, handle: "maya", name: "Maya", heading: { main: "Maya", below: "Instagram @mayamakes" }, price: "Free calls", languages: ["English"], seen: false, rating: { average: 4.8, count: 21 }, photoId: null, availableNow: false, nextOpen: null }] },
      }),
    ).toBe(true);
  });

  it("takes one of the person's own requests with how it stands by name, with none, and with a name it does not know yet (plans/171, piece 2d)", () => {
    const own = { id: "b2", name: "Maya", startsAt: "2026-11-22T20:00:00.000Z", endsAt: "2026-11-22T20:30:00.000Z", words: "waiting for the host's answer" };
    for (const standing of ["waiting", "card", "keptCard", null, "somethingNew"]) expect(isHome({ ...home, calendar: { ...home.calendar, own: [{ ...own, standing }] } })).toBe(true);
    // A server from before the piece sends no name at all.
    expect(isHome({ ...home, calendar: { ...home.calendar, own: [own] } })).toBe(true);
    // A name is a word, or nothing.
    for (const standing of [1, true, {}, ["waiting"]]) expect(isHome({ ...home, calendar: { ...home.calendar, own: [{ ...own, standing }] } })).toBe(false);
  });

  it("takes the server's own sentences for a booking whose month is being paid and for \"My member time\", and a server that sends none (plans/171, piece 4c)", () => {
    const own = { id: "b2", name: "Maya", startsAt: "2026-11-22T20:00:00.000Z", endsAt: "2026-11-22T20:30:00.000Z", words: "this month's payment is being taken; open it to finish the booking", standing: null };
    const withOwn = (more: object) => isHome({ ...home, calendar: { ...home.calendar, own: [{ ...own, ...more }] } });
    expect(withOwn({ line: "My request: this month's payment is being taken; open it to finish the booking", said: "{day}, {time}, I asked {name} for a call, this month's payment is being taken; open it to finish the booking" })).toBe(true);
    expect(withOwn({})).toBe(true);
    for (const bad of [{ line: 1 }, { said: null }, { line: ["x"] }]) expect(withOwn(bad)).toBe(false);

    const line = { name: "Maya", handle: "maya", left: "45 minutes left", until: "2026-12-14T20:00:00.000Z", book: true };
    const withLine = (more: object, title?: unknown) => isHome({ ...home, memberTime: [{ ...line, ...more }], ...(title === undefined ? {} : { memberTimeTitle: title }) });
    expect(withLine({ line: [{ bold: "45 minutes" }, " left until ", { time: "2026-12-14T20:00:00.000Z" }], bookSaid: "Book" }, "My member time")).toBe(true);
    expect(withLine({})).toBe(true);
    for (const bad of [{ line: [] }, { line: "45 minutes left" }, { line: [{ time: "soon" }] }, { bookSaid: 1 }]) expect(withLine(bad, "My member time")).toBe(false);
    expect(withLine({}, 5)).toBe(false);
  });

  it("\"My member time\" from a server from before piece 4c (no heading, no whole line, no \"Book\"): drawn as before, in English, from the old fields", () => {
    // The answer as such a server sends it: taken, and none of the new fields in it.
    const old = { name: "Maya", handle: "maya", left: "45 minutes left", until: "2026-12-14T20:00:00.000Z", book: true, photoId: null };
    const answer = { ...home, memberTime: [old] };
    expect(isHome(answer)).toBe(true);
    expect(answer.memberTimeTitle).toBeUndefined();
    // The heading, the time in bold without its " left", then " left until " and the day for the phone to write, and "Book".
    expect(memberTimeTitle(answer.memberTimeTitle)).toBe("My member time");
    expect(memberTimeRow(old)).toEqual({ line: [{ bold: "45 minutes" }, " left until ", { time: "2026-12-14T20:00:00.000Z" }], bookSaid: "Book" });
    // Words that do not end in " left" are bold whole, as they were.
    expect(memberTimeRow({ ...old, left: "1 hour" }).line).toEqual([{ bold: "1 hour" }, " until ", { time: "2026-12-14T20:00:00.000Z" }]);
    // What a server since then sends is what is drawn, whatever the old fields say.
    const sent = { ...old, line: [{ time: "2026-12-14T20:00:00.000Z" }, ": noch ", { bold: "45 Minuten" }], bookSaid: "Buchen" };
    expect(memberTimeRow(sent)).toEqual({ line: sent.line, bookSaid: "Buchen" });
    expect(memberTimeTitle("Meine Mitgliedszeit")).toBe("Meine Mitgliedszeit");
  });

  it("is not taken when a part is missing or is not what it should be", () => {
    for (const bad of [
      {},
      null,
      [],
      { ...home, serverNow: "soon" },
      { ...home, calls: [{ id: "c1" }] },
      { ...home, calls: undefined },
      { ...home, next: { id: "c1" } },
      // Whether the next call is urgent is the server's to say: an answer without it is not taken.
      { ...home, next: { id: "c1", opensAt: "2026-11-20T19:50:00.000Z", notPaid: false } },
      { ...home, calendar: { ...home.calendar, own: undefined } },
      // A host's dated notes and kept times (plans/69, part 6): each list must be there, a note on a real day with the mark "Remove" goes through.
      { ...home, calendar: { ...home.calendar, notes: undefined } },
      { ...home, calendar: { ...home.calendar, notes: [{ id: "n1", day: "2026-02-31", name: "Sam", text: "Exam today.", key: "mark" }] } },
      { ...home, calendar: { ...home.calendar, notes: [{ id: "n1", day: "2026-12-12", name: "Sam", text: "Exam today." }] } },
      { ...home, calendar: { ...home.calendar, kept: undefined } },
      { ...home, calendar: { ...home.calendar, kept: [{ id: "k1", name: "Ben", startsAt: "soon", endsAt: "2026-11-22T20:30:00.000Z" }] } },
      { ...home, calendar: { ...home.calendar, own: [{ id: "b2", name: "Maya", startsAt: "2026-11-22T20:00:00.000Z" }] } },
      { ...home, memberTime: undefined },
      { ...home, memberTime: [{ name: "Maya", handle: "maya", left: "45 minutes left", until: "2026-12-14T20:00:00.000Z" }] },
      { ...home, calendar: undefined },
      { ...home, toAnswer: { count: "2", shown: [] } },
      { ...home, followed: { total: 1 } },
      { ...home, suggested: { day: "2026-11-20" } },
      { ...home, takeCalls: "yes" },
      // Inside the lists too: a part the screen reads that is not there would break the screen, not show an error.
      { ...home, calendar: { ...home.calendar, day: 5 } },
      { ...home, calendar: { ...home.calendar, day: "tomorrow" } },
      { ...home, calendar: { ...home.calendar, day: "2026-02-31" } },
      { ...home, calendar: { ...home.calendar, asks: [{ startsAt: "2026-11-20T20:00:00.000Z" }] } },
      { ...home, calls: [{ ...call("c1", "2026-11-20T20:00:00.000Z", 30), about: { words: "hello" } }] },
      { ...home, toAnswer: { count: 1, times: 1, shown: [{ id: "b1" }] } },
      // How often the two have talked (plans/100): a count, and the day of the last call only when there was one.
      { ...home, toAnswer: { count: 1, times: 1, shown: [{ id: "b1", startsAt: "2026-11-21T20:00:00.000Z", endsAt: "2026-11-21T20:30:00.000Z", minutes: 30, price: "free", name: "Ben", respondBy: null }] } },
      { ...home, toAnswer: { count: 1, times: 1, shown: [{ id: "b1", startsAt: "2026-11-21T20:00:00.000Z", endsAt: "2026-11-21T20:30:00.000Z", minutes: 30, price: "free", name: "Ben", respondBy: null, callsBefore: 0, lastCallAt: "2026-11-01T20:00:00.000Z" }] } },
      { ...home, followed: { total: 1, hosts: [{ name: "Maya" }] } },
      { ...home, followed: { total: 1, hosts: [{ name: "Maya", handle: "maya", available: false, photoId: null, week: { label: "Open times: Thu", days: [{ letter: "T", open: "yes" }] } }] } },
      { ...home, followed: { total: 1, hosts: [{ name: "Maya", handle: "maya", available: false, photoId: null, week: "Thu" }] } },
      { ...home, suggested: { day: "2026-11-20", made: true, shownFirst: 3, why: "…", hosts: [{ place: 1, handle: "maya", name: "Maya", heading: { main: "Maya", below: "Instagram @mayamakes" }, price: "Free calls", seen: false, rating: null, photoId: null, availableNow: false, nextOpen: null }] } },
      { ...home, hosting: { page: 7 } },
      { ...home, hosting: { page: "ada", shareUrl: 7 } },
      { ...home, hosting: { page: "ada", shareUrl: null, visits: "42 visits" } },
      { ...home, hosting: { page: "ada", shareUrl: null, visits: [42] } },
      { ...home, hosting: { page: "ada", shareUrl: null, visits: null, followers: 5 } },
      { ...home, hosting: { page: "ada", shareUrl: null, visits: null, followers: null, waiting: 4 } },
      { ...home, hosting: { page: "ada", shareUrl: null, visits: null, followers: null, waiting: "4 people are waiting for a time with you", waitingLead: 4 } },
      // The same sentence in parts (plans/171, part 3, piece 3r): plain words and bold words only, and never empty.
      { ...home, hosting: { page: "ada", shareUrl: null, visits: null, followers: null, waiting: "4 people are waiting for a time with you", waitingParts: "4 people" } },
      { ...home, hosting: { page: "ada", shareUrl: null, visits: null, followers: null, waiting: "4 people are waiting for a time with you", waitingParts: [] } },
      { ...home, hosting: { page: "ada", shareUrl: null, visits: null, followers: null, waiting: "4 people are waiting for a time with you", waitingParts: [{ bold: 4 }, " are waiting"] } },
      { ...home, hosting: { page: "ada", shareUrl: null, visits: null, followers: null, waiting: "4 people are waiting for a time with you", waitingParts: [{ time: "2026-11-20T20:00:00.000Z" }] } },
      // The line about a bank dispute: whole, or not there at all.
      { ...home, dispute: undefined },
      { ...home, dispute: "du_1TomsDispute" },
      { ...home, dispute: { id: "du_1TomsDispute" } },
      { ...home, dispute: { id: "du_1TomsDispute", words: [] } },
      { ...home, dispute: { id: "../x", words: ["A bank dispute waits for your answer."] } },
      { ...home, dispute: { id: "du_1TomsDispute", words: ["until ", { time: "tomorrow" }] } },
    ]) {
      expect(isHome(bad)).toBe(false);
    }
  });

  it("\"Insights\", the way to a host's numbers: the server's word, or none; a server from before it is still taken (plans/161)", () => {
    const hosting = { page: "ada", shareUrl: null, visits: null, followers: "5 followers" };
    expect(isHome({ ...home, hosting })).toBe(true);
    expect(isHome({ ...home, hosting: { ...hosting, insights: null } })).toBe(true);
    expect(isHome({ ...home, hosting: { ...hosting, insights: "Insights" } })).toBe(true);
    expect(isHome({ ...home, hosting: { ...hosting, insights: true } })).toBe(false);
  });

  it("a host who is on hold: the server's box, whole or not there; a server from before it is still taken (plans/179)", () => {
    const hosting = { page: "ada", shareUrl: null, visits: null, followers: null };
    const box = { sentence: "Customers told us that someone other than you took their calls. Nobody can book you until you pass a face check.", button: "Do the face check", page: "/face-check" };
    expect(isHome({ ...home, hosting: { ...hosting, hold: null } })).toBe(true);
    expect(isHome({ ...home, hosting: { ...hosting, hold: box } })).toBe(true);
    for (const broken of ["on hold", [], {}, { ...box, sentence: "" }, { ...box, button: "" }, { ...box, button: null }, { ...box, page: "/account" }, { ...box, page: "https://example.com/face-check" }]) {
      expect(isHome({ ...home, hosting: { ...hosting, hold: broken } })).toBe(false);
    }
  });

  it("a host who is not taking calls after missed calls: the server's box, whole or not there; a server from before it is still taken (plans/99)", () => {
    const hosting = { page: "ada", shareUrl: null, visits: null, followers: null };
    const box = { title: "You are not taking calls at the moment.", paragraphs: [["You were not there for two booked calls in a row: ", "with Dan on ", { time: "2027-03-05T15:00:00.000Z" }, "."], ["You can start again now."]], button: "Take calls again" };
    expect(isHome({ ...home, hosting })).toBe(true);
    expect(isHome({ ...home, hosting: { ...hosting, callsPause: null } })).toBe(true);
    expect(isHome({ ...home, hosting: { ...hosting, callsPause: box } })).toBe(true);
    // The pause only Connect can lift has no button.
    expect(isHome({ ...home, hosting: { ...hosting, callsPause: { ...box, button: null } } })).toBe(true);
    for (const broken of ["paused", [], {}, { ...box, title: "" }, { ...box, paragraphs: [] }, { ...box, paragraphs: "You were not there." }, { ...box, paragraphs: [[]] }, { ...box, paragraphs: [["on ", { time: "Friday" }]] }, { ...box, button: "" }, { ...box, button: true }, { title: box.title, paragraphs: box.paragraphs }]) {
      expect(isHome({ ...home, hosting: { ...hosting, callsPause: broken } })).toBe(false);
    }
  });

  it("a host's link to share: the full address, or none for a page that is hidden or not live; a server from before it is still taken", () => {
    expect(isHome({ ...home, hosting: { page: null, shareUrl: null } })).toBe(true);
    expect(isHome({ ...home, hosting: { page: "ada" } })).toBe(true);
  });

  it("the green button for what a host still needs to accept a call: whole, or none; a server from before it is still taken", () => {
    const hosting = { page: "ada", shareUrl: "https://connect.example/@ada", visits: null };
    const agree = { line: "By continuing you agree to the <notice>Identity Check Notice</notice>.", name: "identity-check-notice", version: "2026-12-25", href: "/legal/identity-check-notice/2026-12-25" };
    expect(isHome({ ...home, hosting: { ...hosting, accept: { does: "both", button: "Verify who I am and set up payouts", agree } } })).toBe(true);
    expect(isHome({ ...home, hosting: { ...hosting, accept: { does: "payouts", button: "Set up payouts", agree: null } } })).toBe(true);
    expect(isHome({ ...home, hosting: { ...hosting, accept: null } })).toBe(true);
    expect(isHome({ ...home, hosting })).toBe(true);
    // A button without words, one that does something unknown, and one that starts a check without its notice are no answer.
    for (const accept of [{ does: "both", button: "", agree }, { does: "something", button: "Go", agree: null }, { does: "identity", button: "Verify who I am", agree: null }, "Verify who I am", 1]) expect(isHome({ ...home, hosting: { ...hosting, accept } })).toBe(false);
  });

  it("the top of a host's Home: the button, then her address written out with \"Share my link\", before the next call; and no second \"Share my link\" under her numbers", () => {
    expect(addressShown("https://creatorblvd.com/@ada")).toBe("creatorblvd.com/@ada");
    expect(addressShown("http://localhost:3000/@ada")).toBe("localhost:3000/@ada");
    const read = (path: string) => readFileSync(join(__dirname, path), "utf8");
    const screen = read("../app/(tabs)/index.tsx");
    const [button, row, next] = ["<TopAccept setup={home.hosting?.accept ?? null} ", "<ShareRow handle={home.hosting.page} url={home.hosting.shareUrl} />", "<NextCall "].map((mark) => screen.indexOf(mark));
    expect(button).toBeGreaterThan(-1);
    expect(row).toBeGreaterThan(button);
    expect(next).toBeGreaterThan(row);
    expect(read("../home/numbers.tsx")).not.toContain("Share.share");
  });

  it("the lines about visits to a host's page: the server's lines, or none while counting is off; a server from before them is still taken", () => {
    expect(isHome({ ...home, hosting: { page: "ada", shareUrl: "https://connect.example/@ada", visits: null } })).toBe(true);
    expect(isHome({ ...home, hosting: { page: "ada", shareUrl: "https://connect.example/@ada" } })).toBe(true);
  });

  it('"Sam asked for a refund": each row whole, with or without a time to answer by; a server from before the rows is still taken', () => {
    const row = { callId: "0b0e7c8a-5f0e-4a57-9d0c-3a8f1f2c9d11", lead: "Sam asked for a refund", callAt: "2026-12-24T17:00:00.000Z", call: " call", answerBy: { words: "Answer by ", at: "2026-12-25T19:02:00.000Z" } };
    expect(isHome(home)).toBe(true);
    expect(isHome({ ...home, refundRequests: [] })).toBe(true);
    expect(isHome({ ...home, refundRequests: [row] })).toBe(true);
    // After that time has passed the row stays, without its second line.
    expect(isHome({ ...home, refundRequests: [{ ...row, answerBy: null }] })).toBe(true);
    for (const broken of [{ ...row, callId: "the call" }, { ...row, callId: "-".repeat(36) }, { ...row, lead: "" }, { ...row, callAt: "one day" }, { ...row, call: 4 }, { ...row, answerBy: "tomorrow" }, { ...row, answerBy: { words: "", at: row.answerBy.at } }, { ...row, answerBy: { words: "Answer by ", at: "soon" } }, { ...row, answerBy: undefined }, "Sam"]) expect(isHome({ ...home, refundRequests: [broken] })).toBe(false);
    expect(isHome({ ...home, refundRequests: "none" })).toBe(false);
  });

  it('"Maya Chen is available now": each host whole; a server from before the rows is still taken', () => {
    const row = { name: "Maya Chen", handle: "mayacooks", photoId: null, words: "Maya Chen is available now" };
    expect(isHome({ ...home, nowForYou: [row] })).toBe(true);
    expect(isHome({ ...home, nowForYou: [{ ...row, photoId: "photo-1" }] })).toBe(true);
    expect(isHome({ ...home, nowForYou: [] })).toBe(true);
    // The name of the row's "×": a server from before it sends none.
    expect(isHome({ ...home, nowForYou: [{ ...row, hide: 'Hide "Maya Chen is available now"' }] })).toBe(true);
    for (const broken of [{ ...row, hide: "" }, { ...row, hide: 4 }, { ...row, hide: null }]) expect(isHome({ ...home, nowForYou: [broken] })).toBe(false);
    for (const broken of [{ ...row, handle: "" }, { ...row, handle: "maya chen" }, { ...row, handle: null }, { ...row, words: "" }, { ...row, photoId: 7 }, { ...row, name: undefined }, "Maya"]) expect(isHome({ ...home, nowForYou: [broken] })).toBe(false);
    expect(isHome({ ...home, nowForYou: "none" })).toBe(false);
  });

  it('"Check in with Sam": her reminders whose day has come, each whole; a server from before them is still taken', () => {
    const row = { id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72", key: "mark-of-maya-and-sam", words: "Check in with Sam", done: "Done" };
    expect(isHome({ ...home, checkIns: [row] })).toBe(true);
    expect(isHome({ ...home, checkIns: [] })).toBe(true);
    for (const broken of [{ ...row, id: "7" }, { ...row, key: "" }, { ...row, words: "" }, { ...row, done: undefined }, "Sam"]) expect(isHome({ ...home, checkIns: [broken] })).toBe(false);
    expect(isHome({ ...home, checkIns: "none" })).toBe(false);
  });

  it("her reminders whole, on the home screen and on the calendar: a real day, her words or none, people by their marks (plans/159, part 3)", () => {
    const one = { id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72", day: "2026-11-21", text: "Send the recipe", people: [{ key: "mark-of-maya-and-sam", name: "Sam Lee" }] };
    const nobody = { ...one, people: [] };
    const noWords = { ...one, text: "" };
    expect(isHome({ ...home, reminders: [one, nobody, noWords] })).toBe(true);
    expect(isHome({ ...home, reminders: [] })).toBe(true);
    expect(isHome({ ...home, calendar: { ...home.calendar, reminders: [one, nobody], remind: true } })).toBe(true);
    expect(isHome({ ...home, calendar: { ...home.calendar, remind: false } })).toBe(true);
    const broken = [{ ...one, id: "7" }, { ...one, day: "2026-02-30" }, { ...one, day: "tomorrow" }, { ...one, text: null }, { ...one, people: [{ key: "", name: "Sam" }] }, { ...one, people: [{ key: "mark" }] }, { ...one, people: "Sam" }, "Sam"];
    for (const bad of broken) {
      expect(isHome({ ...home, reminders: [bad] })).toBe(false);
      expect(isHome({ ...home, calendar: { ...home.calendar, reminders: [bad] } })).toBe(false);
    }
    expect(isHome({ ...home, reminders: "none" })).toBe(false);
    expect(isHome({ ...home, calendar: { ...home.calendar, remind: "yes" } })).toBe(false);
    // "Add a person": the people a reminder can be about.
    expect(isReminderPeople({ people: [{ key: "mark-of-maya-and-sam", name: "Sam Lee" }] })).toBe(true);
    expect(isReminderPeople({ people: [] })).toBe(true);
    for (const bad of [null, {}, { people: "Sam" }, { people: [{ key: "", name: "Sam" }] }, { people: [{ key: "mark" }] }, { people: ["Sam"] }]) expect(isReminderPeople(bad)).toBe(false);
  });

  it("a host's row \"Follow up\": absent, none, or a title and a button with whole people", () => {
    const one = { key: "k".repeat(43), name: "Sam Rivera", photoId: null, last: "First call Dec 21", says: "Message Sam Rivera", hide: "Take Sam Rivera off this list" };
    const row = { title: "Follow up", button: "Message" };
    expect(isHome({ ...home, followUp: null })).toBe(true);
    expect(isHome({ ...home, followUp: { ...row, people: [one, { ...one, photoId: "0b7e7c3e-3a9d-4a8e-9a57-0d7c2f4a1b11" }] } })).toBe(true);
    for (const broken of [{ ...one, key: "short" }, { ...one, name: "" }, { ...one, last: undefined }, { ...one, photoId: 7 }, { ...one, says: "" }, { ...one, hide: undefined }, "Sam"]) expect(isHome({ ...home, followUp: { ...row, people: [broken] } })).toBe(false);
    // A person's whole box as one sentence for a screen reader (plans/171, part 3, piece 3r): a text, or left out by an older server.
    expect(isHome({ ...home, followUp: { ...row, people: [{ ...one, label: "Message Sam. First call Dec 21" }] } })).toBe(true);
    for (const label of ["", 7, null]) expect(isHome({ ...home, followUp: { ...row, people: [{ ...one, label }] } })).toBe(false);
    expect(isHome({ ...home, hosting: { page: "ada", shareUrl: null, visits: null, followers: null, waiting: "4 Personen warten", waitingLead: null, waitingParts: ["Es warten ", { bold: "4 Personen" }] } })).toBe(true);
    expect(isHome({ ...home, hosting: { page: "ada", shareUrl: null, visits: null, followers: null, waiting: null, waitingLead: null, waitingParts: null } })).toBe(true);
    expect(isHome({ ...home, followUp: { ...row, people: [] } })).toBe(false);
    expect(isHome({ ...home, followUp: { ...row, title: "", people: [one] } })).toBe(false);
    expect(isHome({ ...home, followUp: { title: "Follow up", people: [one] } })).toBe(false);
  });

  it("the two rows as one box: absent, none, or a title with what the \"i\" says", () => {
    const about = { label: "About this list", lines: ["First call with me in the last week", "No call for more than 45 days, or for longer than is usual for them"] };
    expect(isHome({ ...home, followUpRow: null })).toBe(true);
    expect(isHome({ ...home, followUpRow: { title: "Follow up", about } })).toBe(true);
    // The line that leads in: left out by a server from before it; never empty, never something else.
    expect(isHome({ ...home, followUpRow: { title: "Follow up", about: { ...about, lead: "Suggested people to follow up with:" } } })).toBe(true);
    expect(isHome({ ...home, followUpRow: { title: "Follow up", about: { ...about, lead: "" } } })).toBe(false);
    expect(isHome({ ...home, followUpRow: { title: "Follow up", about: { ...about, lead: 3 } } })).toBe(false);
    for (const broken of [{ title: "", about }, { title: "Follow up" }, { title: "Follow up", about: { ...about, label: "" } }, { title: "Follow up", about: { ...about, lines: [] } }, { title: "Follow up", about: { ...about, lines: ["", "x"] } }, { title: "Follow up", about: { ...about, lines: "x" } }, "Follow up"]) expect(isHome({ ...home, followUpRow: broken })).toBe(false);
  });

  it("a host's row \"Haven't seen lately\": absent, none, or a title with whole people", () => {
    const one = { key: "k".repeat(43), name: "Sam Rivera", photoId: null, last: "Last call Nov 2", says: "Message Sam Rivera", hide: "Take Sam Rivera off this list" };
    expect(isHome({ ...home, lately: null })).toBe(true);
    expect(isHome({ ...home, lately: { title: "Haven't seen lately", people: [one, { ...one, photoId: "0b7e7c3e-3a9d-4a8e-9a57-0d7c2f4a1b11" }] } })).toBe(true);
    for (const broken of [{ ...one, key: "short" }, { ...one, name: "" }, { ...one, last: undefined }, { ...one, photoId: 7 }, { ...one, hide: "" }, "Sam"]) expect(isHome({ ...home, lately: { title: "Haven't seen lately", people: [broken] } })).toBe(false);
    expect(isHome({ ...home, lately: { title: "Haven't seen lately", people: [] } })).toBe(false);
    expect(isHome({ ...home, lately: { title: "", people: [one] } })).toBe(false);
    // The small button's word: there or not (a server of before it), never something else.
    expect(isHome({ ...home, lately: { title: "Haven't seen lately", button: "Message", people: [one] } })).toBe(true);
    expect(isHome({ ...home, lately: { title: "Haven't seen lately", button: 7, people: [one] } })).toBe(false);
    expect(isHome({ ...home, lately: "nobody" })).toBe(false);
  });

  it("a host with a bank dispute that waits for her choice: the line with its moment, and the dispute's number", () => {
    expect(isHome({ ...home, dispute: { id: "du_1TomsDispute", words: ["A bank dispute waits for your answer until ", { time: "2026-12-21T19:20:00.000Z" }, "."] } })).toBe(true);
  });
});

describe("the calendar, laid out in the phone's own time zone", () => {
  const serverNow = "2026-11-20T18:00:00.000Z";

  it("shows three days from today, by the phone's clock, whatever the server's is", () => {
    // 18:00 on the world's clock is still the 20th in Los Angeles, and already the 21st in Tokyo.
    expect(calendarView({ calls: [], asks: [], own: [], day: null, serverNow, zone: "America/Los_Angeles" }).days).toEqual(["2026-11-20", "2026-11-21", "2026-11-22"]);
    expect(calendarView({ calls: [], asks: [], own: [], day: null, serverNow, zone: "Asia/Tokyo" }).days).toEqual(["2026-11-21", "2026-11-22", "2026-11-23"]);
    expect(calendarView({ calls: [], asks: [], own: [], day: "2026-12-01", serverNow, zone: "Asia/Tokyo" }).days).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
  });

  it("puts one call under different days for two phones in different zones", () => {
    // 03:00 on the world's clock on the 21st: the evening of the 20th in Los Angeles, noon of the 21st in Tokyo.
    const one = call("c1", "2026-11-21T03:00:00.000Z", 30);
    const la = calendarView({ calls: [one], asks: [], own: [], day: null, serverNow, zone: "America/Los_Angeles" });
    const tokyo = calendarView({ calls: [one], asks: [], own: [], day: null, serverNow, zone: "Asia/Tokyo" });
    expect(la.pieces.map((p) => [p.day, p.from, p.to])).toEqual([["2026-11-20", 19 * 60, 19 * 60 + 30]]);
    expect(tokyo.pieces.map((p) => [p.day, p.from, p.to])).toEqual([["2026-11-21", 12 * 60, 12 * 60 + 30]]);
  });

  it("draws a call across midnight in both days, and lists it under the first", () => {
    // 23:45 to 00:45 in Los Angeles.
    const late = call("late", "2026-11-21T07:45:00.000Z", 60);
    const view = calendarView({ calls: [late], asks: [], own: [], day: null, serverNow, zone: "America/Los_Angeles" });
    expect(view.pieces.map((p) => [p.day, p.from, p.to])).toEqual([
      ["2026-11-20", 23 * 60 + 45, 24 * 60],
      ["2026-11-21", 0, 45],
    ]);
    expect(view.firstDayOf.get("late")).toBe("2026-11-20");
    expect(view.inView.map((c) => c.id)).toEqual(["late"]);
    // The hours drawn stretch to hold it: from midnight to midnight.
    expect(view.hours).toEqual({ from: 0, to: 24 });
  });

  it("stands a call and a time asked for side by side when they would cover each other", () => {
    const one = call("c1", "2026-11-20T21:00:00.000Z", 30, { hosting: true });
    const ask: AppAsk = { startsAt: "2026-11-20T21:00:00.000Z", endsAt: "2026-11-20T21:30:00.000Z", count: 2 };
    const view = calendarView({ calls: [one], asks: [ask], own: [], day: null, serverNow, zone: "America/Los_Angeles" });
    expect(view.pieces).toHaveLength(2);
    expect(view.pieces.every((p) => p.lanes === 2)).toBe(true);
    expect(new Set(view.pieces.map((p) => p.lane)).size).toBe(2);
    expect(view.pieces.find((p) => p.ask)?.ask?.count).toBe(2);
  });

  it("her own request is a piece of its own beside a call at the same time, and one on a day not in view is named apart (plans/69, choices F and F3)", () => {
    const one = call("c1", "2026-11-20T21:00:00.000Z", 30);
    const here: AppOwnAsk = { id: "b1", name: "Maya Makes", startsAt: "2026-11-20T21:00:00.000Z", endsAt: "2026-11-20T21:30:00.000Z", words: "waiting for the host's answer" };
    const far: AppOwnAsk = { id: "b2", name: "Ben", startsAt: "2026-12-24T20:00:00.000Z", endsAt: "2026-12-24T20:30:00.000Z", words: "card details needed to send it" };
    const view = calendarView({ calls: [one], asks: [], own: [here, far], day: null, serverNow, zone: "America/Los_Angeles" });
    expect(view.pieces).toHaveLength(2);
    expect(view.pieces.find((p) => p.own)?.own?.id).toBe("b1");
    expect(view.pieces.every((p) => p.lanes === 2)).toBe(true);
    expect(view.ownInView.map((ask) => ask.id)).toEqual(["b1"]);
    expect(view.firstDayOfOwn.get("b1")).toBe("2026-11-20");
    expect(view.ownElsewhere.map((ask) => ask.id)).toEqual(["b2"]);
    // Someone with nothing but a request still has a calendar to draw.
    const alone = calendarView({ calls: [], asks: [], own: [here], day: null, serverNow, zone: "America/Los_Angeles" });
    expect(alone.pieces.map((p) => [p.day, p.from, p.own?.id])).toEqual([["2026-11-20", 13 * 60, "b1"]]);
    expect(alone.inView).toEqual([]);
  });

  it("a reminder of hers is in view on its own plain day in every time zone, and alone it is something on the calendar (plans/159, part 3)", () => {
    const reminder = { id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72", day: "2026-11-21", text: "Send the recipe", people: [{ key: "mark-of-sam", name: "Sam Lee" }] };
    const far = { ...reminder, id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a73", day: "2026-12-24" };
    for (const zone of ["America/Los_Angeles", "Asia/Tokyo"]) {
      const view = calendarView({ calls: [], asks: [], own: [], reminders: [reminder, far], day: "2026-11-20", serverNow, zone });
      expect(view.remindersInView.map((one) => one.id)).toEqual([reminder.id]);
      expect(view.empty).toBe(false);
    }
    // A server from before the plan sends none: nothing in view, and days that hold nothing stay "empty".
    const before = calendarView({ calls: [], asks: [], own: [], day: "2026-11-20", serverNow, zone: "America/Los_Angeles" });
    expect(before.remindersInView).toEqual([]);
    expect(before.empty).toBe(true);
  });

  it("a host's dated note is in view on its own plain day in every time zone, and a time she keeps is a piece beside a call (plans/69, part 6)", () => {
    const note: AppDayNote = { id: "n1", day: "2026-11-21", name: "Sam Lee", text: "Exam today, wish him luck.", key: "mark-of-sam" };
    const far: AppDayNote = { id: "n2", day: "2026-12-24", name: "Sam Lee", text: "Later.", key: "mark-of-sam" };
    // The first day in view is the 20th in Los Angeles and the 21st in Tokyo: the note is on the 21st in both, never moved by the zone.
    for (const zone of ["America/Los_Angeles", "Asia/Tokyo", "Pacific/Kiritimati"]) expect(calendarView({ calls: [], asks: [], own: [], notes: [note, far], day: "2026-11-21", serverNow, zone }).notesInView).toEqual([note]);
    expect(calendarView({ calls: [], asks: [], own: [], notes: [note], day: "2026-11-22", serverNow, zone: "America/Los_Angeles" }).notesInView).toEqual([]);
    expect(isHome({ ...home, calendar: { ...home.calendar, shown: true, notes: [note] } })).toBe(true);

    const kept: AppKeptBlock = { id: "k1", name: "Ben Ortiz", startsAt: "2026-11-20T21:00:00.000Z", endsAt: "2026-11-20T21:30:00.000Z" };
    const view = calendarView({ calls: [call("c1", "2026-11-20T21:00:00.000Z", 30)], asks: [], own: [], kept: [kept], day: null, serverNow, zone: "America/Los_Angeles" });
    expect(view.pieces.map((p) => [p.day, p.from, p.kept?.id ?? p.call?.id, p.lanes])).toEqual([
      ["2026-11-20", 13 * 60, "c1", 2],
      ["2026-11-20", 13 * 60, "k1", 2],
    ]);
    // A kept time is no call: it is not in the list of calls, and adds nothing to what was earned.
    expect(view.inView.map((one) => one.id)).toEqual(["c1"]);
    expect(isHome({ ...home, calendar: { ...home.calendar, shown: true, kept: [kept] } })).toBe(true);
  });

  it("the days in view are empty only when nothing the calendar shows is in them (plans/75, choice O)", () => {
    const zone = "America/Los_Angeles";
    const none = { calls: [], asks: [], own: [], notes: [], kept: [], day: null, serverNow, zone };
    expect(calendarView(none).empty).toBe(true);
    // A call, a request to her, a request of her own, a time she keeps, a dated note: each alone keeps the hours drawn.
    const time = { startsAt: "2026-11-20T21:00:00.000Z", endsAt: "2026-11-20T21:30:00.000Z" };
    expect(calendarView({ ...none, calls: [call("c1", time.startsAt, 30)] }).empty).toBe(false);
    expect(calendarView({ ...none, asks: [{ ...time, count: 1 }] }).empty).toBe(false);
    expect(calendarView({ ...none, own: [{ ...time, id: "b1", name: "Maya", words: "waiting for the host's answer" }] }).empty).toBe(false);
    expect(calendarView({ ...none, kept: [{ ...time, id: "k1", name: "Ben Ortiz" }] }).empty).toBe(false);
    expect(calendarView({ ...none, notes: [{ id: "n1", day: "2026-11-21", name: "Sam Lee", text: "Exam today.", key: "mark-of-sam" }] }).empty).toBe(false);
    // All of it on other days: these days are empty, and the arrows lead to the others.
    const far = { startsAt: "2026-12-24T21:00:00.000Z", endsAt: "2026-12-24T21:30:00.000Z" };
    const elsewhere = { ...none, calls: [call("c2", far.startsAt, 30)], kept: [{ ...far, id: "k2", name: "Ben Ortiz" }], notes: [{ id: "n2", day: "2026-12-24", name: "Sam Lee", text: "Later.", key: "mark-of-sam" }] };
    expect(calendarView(elsewhere).empty).toBe(true);
    expect(calendarView({ ...elsewhere, day: "2026-12-24" }).empty).toBe(false);
    // Empty days have no day names, so their heading names the first and the last day: each press on an arrow changes it.
    const heading = datesOf(calendarView(none).days);
    // (The year has a "20" of its own: the first day is looked for beside it.)
    expect(heading.replace("2026", "")).toContain("20");
    expect(heading).toContain("22");
    expect(heading).toContain("2026");
    expect(datesOf(calendarView({ ...none, day: "2026-11-23" }).days)).not.toBe(heading);
  });

  it("lists calls and her own requests of a day as one list, by start time", () => {
    const early: AppOwnAsk = { id: "b1", name: "Maya", startsAt: "2026-11-20T17:00:00.000Z", endsAt: "2026-11-20T17:30:00.000Z", words: "waiting for the host's answer" };
    const late: AppOwnAsk = { id: "b2", name: "Maya", startsAt: "2026-11-20T23:00:00.000Z", endsAt: "2026-11-20T23:30:00.000Z", words: "waiting for the host's answer" };
    const rows = rowsInOrder([call("c1", "2026-11-20T21:00:00.000Z", 30)], [late, early]);
    expect(rows.map((row) => row.call?.id ?? row.ask?.id)).toEqual(["b1", "c1", "b2"]);
  });

  it("leaves out a call that has no part in the days in view", () => {
    const far = call("far", "2026-12-24T20:00:00.000Z", 30);
    const view = calendarView({ calls: [far], asks: [], own: [], day: null, serverNow, zone: "America/Los_Angeles" });
    expect(view.pieces).toEqual([]);
    expect(view.inView).toEqual([]);
  });

  it("adds up what the calls she hosted in these days earned, and nothing else", () => {
    const earned = call("e1", "2026-11-20T17:00:00.000Z", 30, { hosting: true, finished: true, earned: { text: "$37.74", cents: 3774, soFar: false } });
    const booked = call("b1", "2026-11-20T16:00:00.000Z", 30, { finished: true });
    const view = calendarView({ calls: [earned, booked], asks: [], own: [], day: null, serverNow, zone: "America/Los_Angeles" });
    expect(view.total).toEqual({ calls: 1, over: true, earned: usd(3774), scheduled: usd(0) });
    // A call she hosts that is still to come counts too, with what is scheduled for it (plans/95-calendar-week-line.md).
    const coming = call("s1", "2026-11-21T17:00:00.000Z", 30, { hosting: true, scheduled: { cents: 950 } });
    expect(calendarView({ calls: [earned, booked, coming], asks: [], own: [], day: null, serverNow, zone: "America/Los_Angeles" }).total).toEqual({ calls: 2, over: false, earned: usd(3774), scheduled: usd(950) });
    expect(calendarView({ calls: [booked], asks: [], own: [], day: null, serverNow, zone: "America/Los_Angeles" }).total).toBeNull();
  });

  it("adds each money up by itself for a host who has calls in two, the money of her price today first (plans/182, part 12)", () => {
    const usCall = call("e1", "2026-11-20T17:00:00.000Z", 30, { hosting: true, finished: true, earned: { text: "$80.00", cents: 8000, soFar: false } });
    const auCall = call("e2", "2026-11-20T19:00:00.000Z", 30, { hosting: true, finished: true, earned: { text: "A$40.00", cents: 4000, soFar: false, currency: "aud" } });
    const auComing = call("s1", "2026-11-21T17:00:00.000Z", 30, { hosting: true, scheduled: { cents: 6000, currency: "aud" } });
    const input = { calls: [auCall, usCall, auComing], asks: [], own: [], day: null, serverNow, zone: "America/Los_Angeles" };
    // The server names no money for a price in US dollars: US dollars then stand first.
    expect(calendarView(input).total).toEqual({ calls: 3, over: false, earned: [{ currency: "usd", cents: 8000 }, { currency: "aud", cents: 4000 }], scheduled: [{ currency: "aud", cents: 6000 }] });
    expect(calendarView({ ...input, first: "aud" }).total?.earned).toEqual([{ currency: "aud", cents: 4000 }, { currency: "usd", cents: 8000 }]);
  });

  it("places a piece by its minutes, never shorter than the least a call is drawn", () => {
    expect(placeOf({ from: 10 * 60, to: 10 * 60 + 30 }, { from: 9 })).toEqual({ top: 52, height: 25 });
    expect(placeOf({ from: 9 * 60, to: 9 * 60 + 5 }, { from: 9 })).toEqual({ top: 0, height: 12 });
  });
});

describe("small words", () => {
  it("writes a call's start and end, with the zone once, after the end", () => {
    const span = localSpan("2026-12-15T21:55:00Z", 30);
    // "Dec 15, 1:55 PM – 2:25 PM PST" on a phone in California; the test only knows the shape.
    expect(span).toMatch(/^\S+ \d{1,2}, \d{1,2}:\d{2}\s?[AP]M – \d{1,2}:\d{2}\s?[AP]M \S+$/);
    expect(span.startsWith(localTime("2026-12-15T21:55:00Z").split(":")[0])).toBe(true);
  });
  it("gives the start its own zone on the night the clocks change", () => {
    // Only a phone in California can show this; anywhere else the two names are the same and the test says nothing.
    if (Intl.DateTimeFormat().resolvedOptions().timeZone !== "America/Los_Angeles") return;
    expect(localSpan("2026-11-01T08:30:00Z", 30).replace(/\s/g, " ")).toBe("Nov 1, 1:30 AM PDT – 1:00 AM PST");
    expect(localSpan("2026-12-15T21:55:00Z", 30).replace(/\s/g, " ")).toBe("Dec 15, 1:55 PM – 2:25 PM PST");
  });
  it("writes the start alone when there is no length", () => {
    expect(localSpan("2026-12-15T21:55:00Z", null)).toBe(localTime("2026-12-15T21:55:00Z"));
    expect(localSpan("2026-12-15T21:55:00Z", 0)).toBe(localTime("2026-12-15T21:55:00Z"));
  });
  it("writes a running clock", () => {
    expect(clockWords(272)).toBe("4:32");
    expect(clockWords(3872)).toBe("1:04:32");
    expect(clockWords(-5)).toBe("0:00");
  });

  it("the line under \"The room is open\": \"the booked start was\" only once the server's own time has reached the start (plans/61)", () => {
    const start = Date.parse("2026-11-30T17:07:00Z");
    const s = 1000;
    // Before the start, by the phone's count from the server's time: a countdown.
    expect(startLine(HOME_WORDS, SMALL_WORDS, start, start - 120 * s, start - 96 * s, "en")).toBe("The call starts in 1:36.");
    // The phone's count has reached the start, but the answer on the screen was made before it: never "was just now".
    expect(startLine(HOME_WORDS, SMALL_WORDS, start, start - 120 * s, start, "en")).toBe("The call starts now.");
    expect(startLine(HOME_WORDS, SMALL_WORDS, start, start - 120 * s, start + 40 * s, "en")).toBe("The call starts now.");
    // An answer the server made at or after the start: how long ago.
    expect(startLine(HOME_WORDS, SMALL_WORDS, start, start, start + 20 * s, "en")).toBe("The booked start was just now.");
    expect(startLine(HOME_WORDS, SMALL_WORDS, start, start + 5 * s, start + 185 * s, "en")).toBe("The booked start was 3 minutes ago.");
  });

  it("writes a block's time without \"AM\" or \"PM\", as the website's calendar does", () => {
    expect(clockAlone("2026-12-08T06:15:00Z", "America/Los_Angeles", "en-US")).toBe("10:15");
    expect(clockAlone("2026-12-08T22:00:00Z", "America/Los_Angeles", "en-US")).toBe("2:00");
    // Where the clock has 24 hours there is nothing to leave out.
    expect(clockAlone("2026-12-08T22:00:00Z", "Europe/Berlin", "de-DE")).toBe("23:00");
  });

  it("writes the stars a person gave as \"Past calls\" on the website does", () => {
    expect(starsWords(1)).toBe("1 star");
    expect(starsWords(5)).toBe("5 stars");
  });

  it("says the two in another language's own order, once that language has its sentences (plans/171, piece 2a)", () => {
    // Made-up Japanese, where the number comes before "ago" in another place and the count stands first.
    const japanese = translated(SMALL_WORDS, {
      minutesAgo: [SMALL_WORDS.minutesAgo, "{minutes, plural, other {#分前}}"],
      average: [SMALL_WORDS.average, "評価{count, plural, other {#件}}で{average}"],
    });
    const start = Date.parse("2026-11-30T17:07:00Z");
    expect(startLine(HOME_WORDS, japanese, start, start + 5000, start + 185_000, "ja")).toBe("The booked start was 3分前.");
    expect(ratingWords(japanese, { average: 4.8, count: 21 }, "", "ja")).toBe("★ 評価21件で4.8");
    // A sentence with no translation yet stays English, with English plurals.
    expect(startLine(HOME_WORDS, japanese, start, start + 5000, start + 3 * 3600_000 + 65_000, "ja")).toBe("The booked start was 3 hours 1 minute ago.");
  });

  it("says the line under \"The room is open\" in another language's own order too (plans/171, piece 2c)", () => {
    // Made-up German, where the clock and the time ago stand in other places than in English.
    const german = translated(HOME_WORDS, {
      startsIn: [HOME_WORDS.startsIn, "In {clock} beginnt der Anruf."],
      startWas: [HOME_WORDS.startWas, "{ago} war der gebuchte Beginn."],
      startsNow: [HOME_WORDS.startsNow, "Der Anruf beginnt jetzt."],
      minutes: [HOME_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"],
    });
    const start = Date.parse("2026-11-30T17:07:00Z");
    expect(startLine(german, SMALL_WORDS, start, start - 120_000, start - 96_000, "de")).toBe("In 1:36 beginnt der Anruf.");
    expect(startLine(german, SMALL_WORDS, start, start - 120_000, start, "de")).toBe("Der Anruf beginnt jetzt.");
    expect(startLine(german, SMALL_WORDS, start, start, start + 20_000, "de")).toBe("just now war der gebuchte Beginn.");
    // A call's length takes the form its number has in that language.
    expect(lengthOf({ minutes: 1 }, german, "de")).toBe("1 Minute");
    expect(lengthOf({ minutes: 30 }, german, "de")).toBe("30 Minuten");
    expect(lengthOf({ minutes: 30 }, HOME_WORDS, "en")).toBe("30 minutes");
  });

  it("writes dates the phone's own way in English and in the phone's own language, and names the language otherwise (plans/171, part 2, rule 7)", () => {
    expect(dateLocaleFor("en", "ja-JP,en")).toBeUndefined();
    expect(dateLocaleFor("de", "de-AT,en")).toBeUndefined();
    expect(dateLocaleFor("de", "en-US,de")).toBe("de");
    expect(dateLocaleFor("pt-BR", "en")).toBe("pt-BR");
    expect(dateLocaleFor("ja", "")).toBe("ja");
    // Until the language is said, and in English, the writers below are handed nothing: the phone's own way, as before.
    expect(dateLocaleNow()).toBeUndefined();
    const moment = "2026-12-08T22:00:00Z";
    const english = [localTime(moment, { zone: "Europe/Berlin" }), clockAlone(moment, "Europe/Berlin")];
    dateLocaleIs("en", "en-US");
    expect([localTime(moment, { zone: "Europe/Berlin" }), clockAlone(moment, "Europe/Berlin")]).toEqual(english);
    // German on an English phone: the month and the clock are German.
    dateLocaleIs("de", "en-US");
    expect(dateLocaleNow()).toBe("de");
    expect(localTime(moment, { zone: "Europe/Berlin" })).toBe(`${new Date(moment).toLocaleDateString("de", { month: "short", day: "numeric", timeZone: "Europe/Berlin" })}, ${new Date(moment).toLocaleTimeString("de", { hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone: "Europe/Berlin" })}`);
    expect(clockAlone(moment, "Europe/Berlin")).toBe("23:00");
    dateLocaleIs("en", "en-US");
    expect(dateLocaleNow()).toBeUndefined();
  });

  it("keeps a moment together while the app is read from the right (plans/171, part 6)", () => {
    const moment = "2026-12-08T22:00:00Z";
    const plain = (locale: string | undefined) => `${new Date(moment).toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "Europe/Berlin" })}, ${new Date(moment).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone: "Europe/Berlin" })}`;
    // Arabic on an English phone: the moment is Arabic and stands between the two unseen signs.
    dateLocaleIs("ar", "en-US");
    expect(localTime(moment, { zone: "Europe/Berlin" })).toBe(`\u2068${plain("ar")}\u2069`);
    // A moment whose sentence still waits in English is written the English way, and kept together all the same.
    expect(localTime(moment, { zone: "Europe/Berlin", locale: "en-US" })).toBe(`\u2068${plain("en-US")}\u2069`);
    expect(shortDay(moment, "Europe/Berlin").startsWith("\u2068")).toBe(true);
    expect(dateOnly(moment, "Europe/Berlin").endsWith("\u2069")).toBe(true);
    // Every other language: not one sign.
    dateLocaleIs("de", "en-US");
    expect(localTime(moment, { zone: "Europe/Berlin" })).toBe(plain("de"));
    dateLocaleIs("en", "en-US");
    expect(localTime(moment, { zone: "Europe/Berlin" })).toBe(plain(undefined));
  });

  it("writes an average as the website does", () => {
    expect(ratingWords(SMALL_WORDS, { average: 4.8, count: 21 }, `New on ${APP_NAME}`, "en")).toBe("★ 4.8 from 21 ratings");
    expect(ratingWords(SMALL_WORDS, null, `New on ${APP_NAME}`, "en")).toBe(`New on ${APP_NAME}`);
  });
});

describe("a call's length in a row (plans/152, part 3)", () => {
  it("is its minutes, or the server's words for a call now that is still running", () => {
    expect(lengthOf(call("a", "2026-11-20T18:00:00.000Z", 30))).toBe("30 minutes");
    expect(lengthOf(call("b", "2026-11-20T18:00:00.000Z", 75, { noLength: "No fixed length" }))).toBe("No fixed length");
    // Anything that is not words is not shown.
    expect(lengthOf({ minutes: 75, noLength: "" })).toBe("75 minutes");
    expect(lengthOf({ minutes: 75, noLength: 5 as unknown as string })).toBe("75 minutes");
  });
});

describe("a short time for a line of the Messages list (plans/202, rule B2)", () => {
  const now = new Date("2027-01-01T20:00:00Z");
  it("says the clock time for today, the day for the last months, and the year only for long ago", () => {
    expect(shortMoment("2027-01-01T09:30:00Z", now, "America/New_York", "en-US").replace(/\s/g, " ")).toMatch(/4:30 AM/);
    expect(shortMoment("2026-12-27T15:00:00Z", now, "America/New_York", "en-US")).toMatch(/Dec 27$/);
    expect(shortMoment("2025-12-30T15:00:00Z", now, "America/New_York", "en-US")).toMatch(/Dec 30, 2025/);
  });
  it("goes by the day in the reader's own zone", () => {
    // 03:00 UTC on 1 January is still 31 December in New York: not "today" there at 20:00 UTC on 1 January.
    expect(shortMoment("2027-01-01T03:00:00Z", now, "America/New_York", "en-US")).toMatch(/Dec 31$/);
    expect(shortMoment("2027-01-01T03:00:00Z", now, "UTC", "en-US").replace(/\s/g, " ")).toMatch(/3:00 AM/);
  });
});
