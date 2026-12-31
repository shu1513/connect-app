import type { AppHostPage, AppSearch } from "../../../src/lib/app-door/types";
import { byDay, calendarWeekStart, inviteAnswers, inviteSaid, isHeading, isHostPage, isSearch, memberSaid, nowPayAfter, weekStartKnown, weekStartOf } from "./host-rules";

const found: AppSearch = {
  typed: "maya",
  searched: true,
  hint: null,
  hosts: [{ handle: "maya", name: "Maya Makes", heading: { main: "Maya Makes", below: "Instagram @mayamakes" }, about: "I make things.", price: "$25.00 per 15 minutes", languages: ["English"], socials: [{ label: "Instagram", name: "mayamakes" }], rating: { average: 4.8, count: 21 }, photoId: null }],
  more: null,
};

const page: AppHostPage = {
  handle: "maya",
  name: "Maya Makes",
  heading: { main: "Instagram @mayamakes", below: "Maya Makes", url: "https://instagram.com/mayamakes" },
  about: "I make things.",
  photoId: null,
  languages: ["English"],
  rating: null,
  socials: [{ label: "Instagram", name: "mayamakes", url: "https://instagram.com/mayamakes" }],
  own: false,
  report: "Report this page",
  shareUrl: "https://connect.example/@maya",
  tellVisit: true,
  follow: "none",
  price: "$25.00 per 15 minutes",
  seller: null,
  callWords: "A private one-on-one video call. Free to cancel any time before the call starts.",
  verifiedOnly: false,
  confirmId: false,
  now: null,
  ask: { title: "Ask for a call", titleNotNow: "Ask for a call", closed: null, words: "This sends a request.", lengths: [{ minutes: 30, words: "30 minutes, $50.00" }], chosen: 30, starts: ["2026-11-21T20:00:00.000Z"], noTimes: null },
  kept: null,
  membership: null,
};
const keptBox = { title: "Maya has kept a time for you", words: "Nobody else can ask for it.", book: "Book this time", list: [{ id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71", startsAt: "2026-12-24T09:00:00.000Z", length: "30 minutes" }] };

/** The viewer's own membership with the host, as the page carries it: the way to its screen, and nothing running. */
const ownMembership = { id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70", title: "Membership: monthly talk time with Maya", open: "See my membership", invitedUntil: null, state: null, member: null };

describe("the server's answers for search and a host's page", () => {
  it("are taken when they have what the screens read", () => {
    expect(isSearch(found)).toBe(true);
    expect(isSearch({ ...found, hosts: [], hint: "Nobody found." })).toBe(true);
    // "Hosts to explore" (plans/75, part 7): there, null, or not sent at all by a server from before it.
    const explore = { title: "Hosts to explore", available: "Available now", hosts: [{ handle: "maya", name: "Maya", heading: { main: "Maya", below: "Instagram @maya" }, price: "Free calls", rating: null, photoId: null, availableNow: true }] };
    expect(isSearch({ ...found, hosts: [], explore })).toBe(true);
    expect(isSearch({ ...found, explore: null })).toBe(true);
    for (const broken of [{}, "hosts", { ...explore, title: 3 }, { ...explore, available: undefined }, { ...explore, hosts: [{ ...explore.hosts[0], availableNow: "yes" }] }, { ...explore, hosts: [{ ...explore.hosts[0], heading: undefined }] }]) expect(isSearch({ ...found, explore: broken })).toBe(false);
    expect(isHostPage(page)).toBe(true);
    expect(isHostPage({ ...page, membership: ownMembership })).toBe(true);
    expect(isHostPage({ ...page, kept: keptBox })).toBe(true);
    // "We talked 7 times" (plans/164, part 5): there, null, or not sent by a server from before it; never half, never on her own page.
    const together = { times: 7, firstAt: "2026-03-10T18:00:00.000Z", lastAt: "2026-12-02T19:00:00.000Z", ownPhotoId: "p1" };
    expect(isHostPage({ ...page, together })).toBe(true);
    expect(isHostPage({ ...page, together: { ...together, ownPhotoId: null } })).toBe(true);
    expect(isHostPage({ ...page, together: null })).toBe(true);
    for (const broken of [{}, { ...together, times: 0 }, { ...together, times: 1.5 }, { ...together, lastAt: "lately" }, { ...together, firstAt: null }, { ...together, ownPhotoId: 3 }]) expect(isHostPage({ ...page, together: broken })).toBe(false);
    expect(isHostPage({ ...page, own: true, together })).toBe(false);
    // "Add my intro video": a server from before it sends none; its words go to her own page alone.
    expect(isHostPage({ ...page, addIntro: null })).toBe(true);
    expect(isHostPage({ ...page, own: true, addIntro: "Add my intro video" })).toBe(true);
    expect(isHostPage({ ...page, addIntro: "Add my intro video" })).toBe(false);
    expect(isHostPage({ ...page, own: true, addIntro: 1 })).toBe(false);
    // What a press on it opens in place (29 December 2026): only with the link itself; a server from before sends none.
    const inPlace = { form: { label: "Link to a YouTube video from my channel", hint: "It can be public or unlisted.", button: "Save", most: 300 }, note: null, cancel: "Cancel" };
    expect(isHostPage({ ...page, own: true, addIntro: "Add my intro video", addIntroPart: inPlace })).toBe(true);
    expect(isHostPage({ ...page, own: true, addIntro: "Add my intro video", addIntroPart: { form: null, note: "Connect your YouTube channel first.", cancel: "Cancel" } })).toBe(true);
    expect(isHostPage({ ...page, own: true, addIntro: "Add my intro video", addIntroPart: null })).toBe(true);
    expect(isHostPage({ ...page, addIntro: null, addIntroPart: null })).toBe(true);
    expect(isHostPage({ ...page, own: true, addIntro: null, addIntroPart: inPlace })).toBe(false);
    expect(isHostPage({ ...page, own: true, addIntro: "Add my intro video", addIntroPart: { ...inPlace, cancel: 1 } })).toBe(false);
    // A proposed time says until when it is kept (plans/69, decision 4); an ordinary kept time has no such sentence.
    const until = ["Kept for you until ", { time: "2026-12-23T09:00:00.000Z" }, "."];
    expect(isHostPage({ ...page, kept: { ...keptBox, list: [{ ...keptBox.list[0], until }] } })).toBe(true);
    expect(isHostPage({ ...page, kept: { ...keptBox, list: [{ ...keptBox.list[0], until: null }] } })).toBe(true);
    expect(isHostPage({ ...page, kept: { ...keptBox, list: [{ ...keptBox.list[0], until: "tomorrow" }] } })).toBe(false);
    for (const broken of [undefined, {}, { ...keptBox, list: [] }, { ...keptBox, list: [{ ...keptBox.list[0], id: "not-an-id" }] }, { ...keptBox, book: 3 }]) expect(isHostPage({ ...page, kept: broken })).toBe(false);
    expect(isHostPage({ ...page, membership: { ...ownMembership, state: { status: "paused", words: "Your membership is paused." } } })).toBe(true);
    expect(isHostPage({ ...page, follow: null, now: { lengths: [{ minutes: 15, words: "15 minutes" }], answerMinutes: 2, paid: false, freshSeconds: 90 } })).toBe(true);
    expect(
      isHostPage({
        ...page,
        membership: { ...ownMembership, invitedUntil: "2026-12-01T00:00:00.000Z", state: { status: "paused", words: "Your membership is paused." }, member: { left: "1 hour left", until: "2026-12-01T00:00:00.000Z", price: "$15.00 per 15 minutes", held: null, tooLittle: false, canBook: true, lengths: [{ minutes: 30, words: "30 minutes" }], chosen: 30, times: [{ startsAt: "2026-11-21T20:00:00.000Z", membersOnly: true }] } },
      }),
    ).toBe(true);
    // The box's sentences as the server says them, whole (plans/171, part 4, piece 4c): taken, and a server from before sends none.
    const running = { left: "1 hour left", until: "2026-12-01T00:00:00.000Z", price: "$15.00 per 15 minutes", held: null, tooLittle: false, canBook: true, lengths: [{ minutes: 30, words: "30 minutes" }], chosen: 30, times: [] };
    const said = { line: [{ bold: "1 hour left" }, ", until ", { time: "2026-12-01T00:00:00.000Z" }, ". Your price is $15.00 per 15 minutes."], tooLittleWords: "The time you have left does not cover a call with Maya.", noTimes: "There are no open times for this length before your month ends.", membersOnly: "A time for members only", reserveSaid: "Reserve with your membership" };
    const invite = { title: "Maya personally invited you to become a member", words: ["The invitation is open until ", { time: "2026-12-01T00:00:00.000Z" }, "."] };
    expect(isHostPage({ ...page, membership: { ...ownMembership, invitedUntil: "2026-12-01T00:00:00.000Z", invite, member: { ...running, ...said } } })).toBe(true);
    for (const bad of [{ line: [] }, { line: "1 hour left" }, { line: [{ time: "soon" }] }, { noTimes: 1 }, { membersOnly: null }, { reserveSaid: [] }, { tooLittleWords: {} }]) expect(isHostPage({ ...page, membership: { ...ownMembership, member: { ...running, ...bad } } })).toBe(false);
    for (const bad of [{ title: 1, words: ["x"] }, { title: "t", words: [] }, { title: "t" }, "t"]) expect(isHostPage({ ...page, membership: { ...ownMembership, invitedUntil: "2026-12-01T00:00:00.000Z", invite: bad } })).toBe(false);
    // The card as the website draws it (plans/195-invite-with-a-message.md): what she wrote, and "Accept" and "Decline". An older server sends none of it.
    const whole = { ...invite, message: { words: "Sam, I loved our talk today.", from: "Maya" }, inviteId: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70", accept: "Accept", decline: "Decline" };
    expect(isHostPage({ ...page, membership: { ...ownMembership, invitedUntil: "2026-12-01T00:00:00.000Z", invite: whole } })).toBe(true);
    expect(isHostPage({ ...page, membership: { ...ownMembership, invitedUntil: "2026-12-01T00:00:00.000Z", invite: { ...whole, message: null } } })).toBe(true);
    for (const bad of [{ message: "hello" }, { message: { words: "hello" } }, { inviteId: 5 }, { accept: null }, { decline: {} }]) expect(isHostPage({ ...page, membership: { ...ownMembership, invitedUntil: "2026-12-01T00:00:00.000Z", invite: { ...whole, ...bad } } })).toBe(false);
    // The two buttons stand only when both came, with the invitation they are about: otherwise the card keeps its one button.
    expect(inviteAnswers(whole)).toEqual({ inviteId: whole.inviteId, accept: "Accept", decline: "Decline" });
    expect(inviteAnswers(invite)).toBeNull();
    expect(inviteAnswers({ ...whole, decline: "" })).toBeNull();
    // The time left covers no call: her shortest call with that time and the rest by card (plans/169), or nothing (also from a server before it).
    const short = { left: "10 minutes left", until: "2026-12-01T00:00:00.000Z", price: "$15.00 per 15 minutes", held: null, tooLittle: true, canBook: true, lengths: [], chosen: null, times: [] };
    const withPart = (part: unknown) => isHostPage({ ...page, membership: { ...ownMembership, member: { ...short, part } } });
    expect(isHostPage({ ...page, membership: { ...ownMembership, member: short } })).toBe(true);
    expect(withPart(null)).toBe(true);
    expect(withPart({ words: "15 minutes: your 10 member minutes + $6.67", minutes: 15, starts: ["2026-11-21T20:00:00.000Z"] })).toBe(true);
    expect(withPart({ words: "15 minutes: your 10 member minutes + $6.67", minutes: 0, starts: [] })).toBe(false);
    expect(withPart({ words: "15 minutes: your 10 member minutes + $6.67", minutes: 15, starts: ["soon"] })).toBe(false);
  });

  it("the line that says until when a time can be asked for (plans/101): with it, with none, and from a server before it", () => {
    expect(isHostPage({ ...page, ask: { ...page.ask, askUntil: "You can ask Maya for a time until 10 minutes before it starts." } })).toBe(true);
    expect(isHostPage({ ...page, ask: { ...page.ask, askUntil: null } })).toBe(true);
    expect(isHostPage(page)).toBe(true);
  });

  it("are not taken when a part the screens read is missing or wrong", () => {
    for (const bad of [{}, null, [], { ...found, hosts: [{ handle: "maya" }] }, { ...found, searched: "yes" }, { ...found, hosts: [{ ...found.hosts[0], languages: "English" }] }]) expect(isSearch(bad)).toBe(false);
    for (const bad of [
      {},
      null,
      { ...page, ask: undefined },
      { ...page, ask: { ...page.ask, starts: ["tomorrow"] } },
      { ...page, ask: { ...page.ask, lengths: [{ minutes: "30" }] } },
      { ...page, ask: { ...page.ask, askUntil: 10 } },
      { ...page, follow: "maybe" },
      { ...page, socials: [{ label: "Instagram" }] },
      { ...page, now: { lengths: [] } },
      { ...page, membership: { ...ownMembership, member: { left: "1 hour left" } } },
      { ...page, membership: { ...ownMembership, id: "nine" } },
      { ...page, membership: { ...ownMembership, open: "" } },
      { ...page, membership: { invitedUntil: null, state: null, member: null } },
      { ...page, price: 25 },
    ]) {
      expect(isHostPage(bad)).toBe(false);
    }
  });
});

describe("a membership on a host's page from a server from before plans/171, piece 4c (none of the whole sentences)", () => {
  const until = "2026-12-01T00:00:00.000Z";
  // The answer as such a server sends it: the old fields only.
  const oldMember = { left: "1 hour left", until, price: "$15.00 per 15 minutes", held: null, tooLittle: false, canBook: true, lengths: [{ minutes: 30, words: "30 minutes" }], chosen: 30, times: [{ startsAt: "2026-11-21T20:00:00.000Z", membersOnly: true }] };
  const invited = { ...ownMembership, invitedUntil: until };
  const running = { ...ownMembership, member: oldMember };

  it("is taken, and the screen says what it said before that piece, in English, from the old fields", () => {
    expect(isHostPage({ ...page, membership: invited })).toBe(true);
    expect(isHostPage({ ...page, membership: running })).toBe(true);
    // The invitation: its heading, what it is, and until when it is open (the moment is the phone's to write).
    expect(inviteSaid(invited, "Maya")).toEqual({
      title: "Maya personally invited you to become a member",
      words: ["A fixed amount each month, as talk time with Maya at a lower price. This invitation is open until ", { time: until }, "."],
    });
    // Nobody is invited: no card.
    expect(inviteSaid(ownMembership, "Maya")).toBeNull();
    // The member's card: the time left in bold, the end of the month, the price; "too little time", "no times"; and
    // the two lines of the member's calendar (a marked time, and "Reserve" as a screen reader is told it).
    expect(memberSaid(oldMember, "Maya")).toEqual({
      line: [{ bold: "1 hour left" }, ", until ", { time: until }, ". Your price is $15.00 per 15 minutes."],
      tooLittleWords: "The time you have left does not cover a call with Maya. You can still ask for one the ordinary way below, at the regular price.",
      noTimes: "There are no open times for this length before your month ends. Please look again later.",
      membersOnly: "A time for members only",
      reserveSaid: "Reserve with your membership",
    });
  });

  it("what a server since then sends is what is drawn, each sentence by itself", () => {
    const invite = { title: "Maya lädt dich ein", words: ["Offen bis ", { time: until }, "."] };
    expect(inviteSaid({ ...invited, invite }, "Maya")).toEqual(invite);
    const said = { line: [{ time: until }, ": ", { bold: "noch 1 Stunde" }], tooLittleWords: "Zu wenig Zeit.", noTimes: "Keine Termine.", membersOnly: "Nur für Mitglieder", reserveSaid: "Mit der Mitgliedschaft reservieren" };
    expect(memberSaid({ ...oldMember, ...said }, "Maya")).toEqual(said);
    // One sentence alone: that one is the server's, the others are the old ones.
    expect(memberSaid({ ...oldMember, noTimes: "Keine Termine." }, "Maya")).toMatchObject({ noTimes: "Keine Termine.", membersOnly: "A time for members only" });
  });
});

describe("open times, by the phone's own days", () => {
  const starts = ["2026-11-21T07:30:00.000Z", "2026-11-21T03:00:00.000Z", "2026-11-21T08:15:00.000Z", "2026-11-22T20:00:00.000Z"];

  it("puts each time under the day it falls on where the phone is, in order", () => {
    // Los Angeles: 03:00 UTC is the evening before, 07:30 too (23:30), 08:15 is a quarter past midnight.
    expect(byDay(starts, "America/Los_Angeles")).toEqual([
      { day: "2026-11-20", starts: ["2026-11-21T03:00:00.000Z", "2026-11-21T07:30:00.000Z"] },
      { day: "2026-11-21", starts: ["2026-11-21T08:15:00.000Z"] },
      { day: "2026-11-22", starts: ["2026-11-22T20:00:00.000Z"] },
    ]);
    // Tokyo is a day ahead for all of them.
    expect(byDay(starts, "Asia/Tokyo").map((d) => [d.day, d.starts.length])).toEqual([
      ["2026-11-21", 3],
      ["2026-11-23", 1],
    ]);
  });

  it("is empty for no times", () => {
    expect(byDay([], "UTC")).toEqual([]);
  });
});

describe("a host's heading", () => {
  it("whether to send the signal for a visit: yes or no; a server from before it sends none and its page is still taken", () => {
    expect(isHostPage({ ...page, tellVisit: false })).toBe(true);
    expect(isHostPage({ ...page, tellVisit: undefined })).toBe(true);
    expect(isHostPage({ ...page, tellVisit: "yes" })).toBe(false);
  });

  it("is the typed name with the confirmed account below it, or the typed name alone", () => {
    expect(isHeading({ main: "Mia", below: "YouTube @miacooks" })).toBe(true);
    // A page hidden from the public, opened by a member: none of her accounts is shown.
    expect(isHeading({ main: "Mia", below: null })).toBe(true);
    expect(isHeading({ main: "", below: null })).toBe(false);
    expect(isHeading({ below: "Mia" })).toBe(false);
    expect(isHeading(null)).toBe(false);
  });
  it("the two lines of a row while someone types: there or not sent (a server from before 15 December 2026), never broken", () => {
    expect(isSearch({ ...found, hosts: [{ ...found.hosts[0], matched: { main: "Instagram @mayamakes", below: "Maya Makes" } }] })).toBe(true);
    expect(isSearch({ ...found, hosts: [{ ...found.hosts[0], matched: undefined }] })).toBe(true);
    for (const broken of [null, "Instagram @mayamakes", { main: "" }, { below: "Maya Makes" }]) expect(isSearch({ ...found, hosts: [{ ...found.hosts[0], matched: broken }] })).toBe(false);
  });
  it("an answer without it is not taken, for search and for a host's page", () => {
    expect(isSearch({ ...found, hosts: [{ ...found.hosts[0], heading: undefined }] })).toBe(false);
    expect(isHostPage({ ...page, heading: undefined })).toBe(false);
    expect(isHostPage({ ...page, heading: { main: "Maya Makes", below: null, url: null } })).toBe(true);
    expect(isHostPage({ ...page, heading: { main: "Maya Makes", below: null } })).toBe(false);
  });
});

describe("the day the month calendar's weeks start on, from what the phone says (plans/70, part 4)", () => {
  it("is the phone's own day: it counts 1 for Sunday to 7 for Saturday, the calendar 0 to 6", () => {
    expect(weekStartOf(1)).toBe(0);
    expect(weekStartOf(2)).toBe(1);
    expect(weekStartOf(7)).toBe(6);
  });
  it("is Sunday when the phone gives no answer, or one that is no day", () => {
    for (const none of [undefined, null, 0, 8, 1.5, "2"]) expect(weekStartOf(none)).toBe(0);
  });
});

describe("the day the weeks of a host's calendar start on, in the language in effect (plans/171, piece 2e)", () => {
  it("English is exactly as before: the phone's own day, and Sunday when it gives none", () => {
    for (const phone of [1, 2, 3, 4, 5, 6, 7, undefined, null, 0, 8, 1.5, "2"]) {
      expect(calendarWeekStart("en", "en-US", phone)).toBe(weekStartOf(phone));
      // Also on a phone in another language, with the app in English.
      expect(calendarWeekStart("en", "de-DE,en-US", phone)).toBe(weekStartOf(phone));
    }
  });
  it("another language follows its own custom on a phone that does not speak it", () => {
    // German on an American phone whose weeks start on Sunday: Monday.
    expect(calendarWeekStart("de", "en-US", 1)).toBe(1);
    // Arabic on a British phone whose weeks start on Monday: Saturday.
    expect(calendarWeekStart("ar", "en-GB,ar-EG", 2)).toBe(6);
    // Japanese on a German phone: Sunday.
    expect(calendarWeekStart("ja", "de-DE", 2)).toBe(0);
  });
  it("the phone's own language keeps the phone's own day, which its owner may have chosen", () => {
    expect(calendarWeekStart("de", "de-AT,en-US", 1)).toBe(0);
    expect(calendarWeekStart("es", "es-MX", 1)).toBe(0);
    expect(calendarWeekStart("es", "es-ES", 2)).toBe(1);
    // It gives no day: the language's custom.
    expect(calendarWeekStart("de", "de-DE", undefined)).toBe(1);
  });
  it("a phone that gives no day is told apart from one that says Sunday", () => {
    expect(weekStartKnown(1)).toBe(0);
    expect(weekStartKnown(7)).toBe(6);
    for (const none of [undefined, null, 0, 8, 1.5, "2"]) expect(weekStartKnown(none)).toBeNull();
  });
});

describe("a call now with no length (plans/85)", () => {
  const now = { lengths: [], answerMinutes: 2, paid: true, freshSeconds: 20 };
  const payAfter = { words: "Maya can take a call right away.", price: "$20.00 per 15 minutes ($1.33 a minute). You pay for the minutes you talk.", button: "Call now" };
  it("the box's words, price and one button come whole or not at all", () => {
    expect(nowPayAfter(now)).toBeNull();
    expect(nowPayAfter({ ...now, payAfter })).toEqual(payAfter);
    for (const broken of [{}, { ...payAfter, button: " " }, { ...payAfter, price: 3 }, "yes", null]) expect(nowPayAfter({ ...now, payAfter: broken } as never)).toBeNull();
  });
});
