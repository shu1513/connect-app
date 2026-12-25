import { beforeAll, describe, expect, it } from "vitest";
import { INSIGHTS_ENGLISH, INSIGHTS_WORDS } from "@/lib/home/insights-words";
import { translated } from "@/lib/home/translated";
import { INSIGHTS_MEMBERS_WORDS } from "@/lib/posts/member-words";
import { dayOf, isRobot, periodsAt, visitLines, visitMark, visitorAddress } from "./rules";

// plans/72-page-visits.md, part 1: the plain rules of counting visits to a host's page.

const at = (iso: string) => new Date(iso);
const headers = (sent: Record<string, string>) => ({ get: (name: string) => sent[name] ?? null });

const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const INSTAGRAM = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 356.0.0.31.90 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 664279115)";
const TIKTOK = "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A.240205.004; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 trill_370403 TikTok BytedanceWebview/d8a21c6";

describe("the day", () => {
  it("is the calendar day by the world clock, and changes at midnight there", () => {
    expect(dayOf(at("2026-11-30T23:59:59.999Z"))).toBe("2026-11-30");
    expect(dayOf(at("2026-12-01T00:00:00.000Z"))).toBe("2026-12-01");
    // For Mia in Los Angeles a new counting day begins at 4 PM (choice C).
    expect(dayOf(at("2026-11-30T16:00:00-08:00"))).toBe("2026-12-01");
    expect(dayOf(at("2026-11-30T15:59:59-08:00"))).toBe("2026-11-30");
  });
});

describe("the scrambled mark", () => {
  beforeAll(() => {
    process.env.BETTER_AUTH_SECRET ??= "a secret for this test only";
  });

  it("is the same for the same browser on the same host's page on the same day", () => {
    expect(visitMark("2026-11-30", "mia", "203.0.113.7", SAFARI)).toBe(visitMark("2026-11-30", "mia", "203.0.113.7", SAFARI));
  });

  it("is another one on another day, for another host, from another address, and with another browser's name", () => {
    const mark = visitMark("2026-11-30", "mia", "203.0.113.7", SAFARI);
    expect(visitMark("2026-12-01", "mia", "203.0.113.7", SAFARI)).not.toBe(mark);
    expect(visitMark("2026-11-30", "ben", "203.0.113.7", SAFARI)).not.toBe(mark);
    expect(visitMark("2026-11-30", "mia", "203.0.113.8", SAFARI)).not.toBe(mark);
    expect(visitMark("2026-11-30", "mia", "203.0.113.7", INSTAGRAM)).not.toBe(mark);
  });

  it("holds nothing that can be read: not the address, the host or the day", () => {
    const mark = visitMark("2026-11-30", "mia", "203.0.113.7", SAFARI);
    for (const part of ["203.0.113.7", "mia", "2026-11-30", "Safari"]) expect(mark).not.toContain(part);
  });
});

describe("the two periods of 7 days", () => {
  const longOn = at("2026-10-01T12:00:00.000Z");

  it("are today so far with the six days before, and the seven days before those", () => {
    const { last, before, since } = periodsAt(at("2026-12-14T18:30:00.000Z"), longOn);
    expect(last).toEqual({ firstDay: "2026-12-08", lastDay: "2026-12-14", from: at("2026-12-08T00:00:00.000Z"), to: at("2026-12-15T00:00:00.000Z") });
    expect(before).toEqual({ firstDay: "2026-12-01", lastDay: "2026-12-07", from: at("2026-12-01T00:00:00.000Z"), to: at("2026-12-08T00:00:00.000Z") });
    expect(since).toBeNull();
  });

  it("move on at midnight by the world clock", () => {
    expect(periodsAt(at("2026-12-14T23:59:59.999Z"), longOn).last.firstDay).toBe("2026-12-08");
    expect(periodsAt(at("2026-12-15T00:00:00.000Z"), longOn).last.firstDay).toBe("2026-12-09");
  });

  it("in the first 14 days after switching on there is one period only, and it starts at the moment of switching on", () => {
    const onAt = at("2026-12-10T15:00:00.000Z");
    // The same day: everything starts at that moment.
    expect(periodsAt(at("2026-12-10T20:00:00.000Z"), onAt)).toEqual({ last: { firstDay: "2026-12-10", lastDay: "2026-12-10", from: onAt, to: at("2026-12-11T00:00:00.000Z") }, before: null, since: onAt });
    // A week on: the seven days no longer reach back to the switching on, but there is still nothing to compare with.
    const weekOn = periodsAt(at("2026-12-20T09:00:00.000Z"), onAt);
    expect(weekOn.last).toEqual({ firstDay: "2026-12-14", lastDay: "2026-12-20", from: at("2026-12-14T00:00:00.000Z"), to: at("2026-12-21T00:00:00.000Z") });
    expect(weekOn.before).toBeNull();
    expect(weekOn.since).toEqual(onAt);
    // The 14th day (the day of switching on is only half counted, so it may not be in the earlier period).
    expect(periodsAt(at("2026-12-23T23:59:59.000Z"), onAt).before).toBeNull();
  });

  it("from the 15th day on both periods are there, and both are fully counted", () => {
    const onAt = at("2026-12-10T15:00:00.000Z");
    const { last, before, since } = periodsAt(at("2026-12-24T00:00:00.000Z"), onAt);
    expect(since).toBeNull();
    expect(before?.firstDay).toBe("2026-12-11");
    expect(before?.lastDay).toBe("2026-12-17");
    expect(last.firstDay).toBe("2026-12-18");
  });
});

describe("robots", () => {
  it("the built-in browsers of Instagram and TikTok are people, like any ordinary browser", () => {
    for (const name of [SAFARI, INSTAGRAM, TIKTOK, "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"]) expect(isRobot(name), name).toBe(false);
  });

  it("the preview fetchers, the search robots and a headless browser are robots", () => {
    for (const name of [
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      // What iMessage sends for a link's preview.
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0",
      "WhatsApp/2.23.20.0 A",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
      "Mozilla/5.0 (compatible; AhrefsSiteCrawler/6.1)",
      "Baiduspider-render/2.0",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
    ])
      expect(isRobot(name), name).toBe(true);
  });

  it("an empty name is a robot's too", () => {
    expect(isRobot("")).toBe(true);
    expect(isRobot("   ")).toBe(true);
    expect(isRobot(null)).toBe(true);
    expect(isRobot(undefined)).toBe(true);
  });
});

describe("the visitor's internet address", () => {
  it("a header with exactly one valid address is believed", () => {
    expect(visitorAddress(headers({ "x-forwarded-for": "203.0.113.7" }), {}, true)).toBe("203.0.113.7");
    expect(visitorAddress(headers({ "x-forwarded-for": " 203.0.113.7 " }), {}, true)).toBe("203.0.113.7");
  });

  it("a header with several is not believed while no machine of the hosting company is named: the first entry can be made up", () => {
    expect(visitorAddress(headers({ "x-forwarded-for": "198.51.100.1, 203.0.113.7" }), {}, true)).toBeNull();
    expect(visitorAddress(headers({ "x-forwarded-for": "198.51.100.1, 203.0.113.7" }), {}, false)).toBeNull();
  });

  it("with the hosting company's machines named, it is read from the right", () => {
    const settings = { trustedProxies: ["10.0.0.0/8"] };
    expect(visitorAddress(headers({ "x-forwarded-for": "198.51.100.1, 203.0.113.7, 10.1.2.3" }), settings, true)).toBe("203.0.113.7");
    // Only the company's own machines in it: no visitor's address at all.
    expect(visitorAddress(headers({ "x-forwarded-for": "10.1.2.3" }), settings, true)).toBeNull();
  });

  it("something that is no address is not believed, on the real site and on the builder's computer alike", () => {
    expect(visitorAddress(headers({ "x-forwarded-for": "not an address" }), {}, true)).toBeNull();
    expect(visitorAddress(headers({ "x-forwarded-for": "not an address" }), {}, false)).toBeNull();
    expect(visitorAddress(headers({ "x-forwarded-for": "" }), {}, false)).toBeNull();
  });

  it("the local address stands in only where there is no header at all, and never on the real site", () => {
    expect(visitorAddress(headers({}), {}, false)).toBe("127.0.0.1");
    expect(visitorAddress(headers({}), {}, true)).toBeNull();
  });

  it("a long address is cut to its network part, so a device that changes the rest of it still counts once", () => {
    const one = visitorAddress(headers({ "x-forwarded-for": "2001:db8:aa:bb:1111:2222:3333:4444" }), {}, true);
    const sameHome = visitorAddress(headers({ "x-forwarded-for": "2001:db8:aa:bb:9999:8888:7777:6666" }), {}, true);
    const otherHome = visitorAddress(headers({ "x-forwarded-for": "2001:db8:aa:cc:1111:2222:3333:4444" }), {}, true);
    expect(one).not.toBeNull();
    expect(sameHome).toBe(one);
    expect(otherHome).not.toBe(one);
  });

  it("reads the header the settings name", () => {
    const settings = { ipAddressHeaders: ["x-real-ip"] };
    expect(visitorAddress(headers({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.1" }), settings, true)).toBe("203.0.113.9");
  });
});

describe("the words of the lines", () => {
  const many = { visits: 42, requests: 3, members: 1 };
  const earlier = { visits: 35, requests: 2, members: 0 };

  it("the three lines, with the members part for a host who offers a membership", () => {
    expect(visitLines({ last: many, before: earlier, offersMembership: true, since: null })).toEqual([
      "Last 7 days: 42 visits to your page · 3 call requests · 1 new member",
      "The 7 days before: 35 visits · 2 call requests · 0 new members",
      "Visits are an estimate.",
    ]);
  });

  it("one of each is in the singular, and none is in the plural", () => {
    expect(visitLines({ last: { visits: 1, requests: 1, members: 1 }, before: { visits: 0, requests: 0, members: 0 }, offersMembership: true, since: null })).toEqual([
      "Last 7 days: 1 visit to your page · 1 call request · 1 new member",
      "The 7 days before: 0 visits · 0 call requests · 0 new members",
      "Visits are an estimate.",
    ]);
  });

  it("no members part for a host who never had a membership", () => {
    expect(visitLines({ last: { ...many, members: 0 }, before: earlier, offersMembership: false, since: null })).toEqual([
      "Last 7 days: 42 visits to your page · 3 call requests",
      "The 7 days before: 35 visits · 2 call requests",
      "Visits are an estimate.",
    ]);
  });

  it("the members part stays on both lines when one of the two numbers is above zero, also after she stopped offering", () => {
    expect(visitLines({ last: { ...many, members: 0 }, before: { ...earlier, members: 2 }, offersMembership: false, since: null })).toEqual([
      "Last 7 days: 42 visits to your page · 3 call requests · 0 new members",
      "The 7 days before: 35 visits · 2 call requests · 2 new members",
      "Visits are an estimate.",
    ]);
    expect(visitLines({ last: many, before: earlier, offersMembership: false, since: null })[1]).toBe("The 7 days before: 35 visits · 2 call requests · 0 new members");
  });

  it("no members are named at all where they must not be (the phone apps while their memberships switch is off), whatever the numbers", () => {
    expect(visitLines({ last: many, before: { ...earlier, members: 2 }, offersMembership: true, since: null, membersNamed: false })).toEqual([
      "Last 7 days: 42 visits to your page · 3 call requests",
      "The 7 days before: 35 visits · 2 call requests",
      "Visits are an estimate.",
    ]);
    expect(visitLines({ last: many, before: earlier, offersMembership: true, since: null, membersNamed: true })[0]).toBe("Last 7 days: 42 visits to your page · 3 call requests · 1 new member");
  });

  it("in the first 14 days: no second line, and the small line says since when", () => {
    const since = at("2026-12-10T15:00:00.000Z");
    expect(visitLines({ last: many, before: null, offersMembership: true, since })).toEqual(["Last 7 days: 42 visits to your page · 3 call requests · 1 new member", "Visits are an estimate. Counted since December 10."]);
    expect(visitLines({ last: { visits: 0, requests: 0, members: 0 }, before: null, offersMembership: false, since })).toEqual(["Last 7 days: 0 visits to your page · 0 call requests", "Visits are an estimate. Counted since December 10."]);
    // The day is the world clock's, like the counting days.
    expect(visitLines({ last: many, before: null, offersMembership: false, since: at("2026-12-10T23:30:00-08:00") })[1]).toBe("Visits are an estimate. Counted since December 11.");
  });

  it("the line with her new members is one whole sentence, said in the order its translation has (plans/171, piece 4d)", () => {
    expect(INSIGHTS_MEMBERS_WORDS.visitsLast).toBe("Last {days, plural, one {# day} other {# days}}: {visits, plural, one {# visit} other {# visits}} to your page · {requests, plural, one {# call request} other {# call requests}} · {members, plural, one {# new member} other {# new members}}");
    // A made-up German of the first line only, its parts in another order.
    const said = { ...INSIGHTS_ENGLISH, words: translated(INSIGHTS_WORDS, {}), language: "de" as const };
    const members = translated(INSIGHTS_MEMBERS_WORDS, {
      visitsLast: [INSIGHTS_MEMBERS_WORDS.visitsLast, "{members, plural, one {# neues Mitglied} other {# neue Mitglieder}} · {requests, plural, one {# Anfrage} other {# Anfragen}} · {visits, plural, one {# Besuch} other {# Besuche}} deiner Seite in den letzten {days, plural, one {# Tag} other {# Tagen}}"],
    });
    expect(visitLines({ last: { visits: 1234, requests: 3, members: 1 }, before: earlier, offersMembership: true, since: null }, said, members)).toEqual([
      "1 neues Mitglied · 3 Anfragen · 1.234 Besuche deiner Seite in den letzten 7 Tagen",
      // The second line still waits: English, whole.
      "The 7 days before: 35 visits · 2 call requests · 0 new members",
      "Visits are an estimate.",
    ]);
    // Without her members the area "insights" says the two lines, as before.
    expect(visitLines({ last: many, before: earlier, offersMembership: true, since: null, membersNamed: false }, said, members).slice(0, 2)).toEqual(["Last 7 days: 42 visits to your page · 3 call requests", "The 7 days before: 35 visits · 2 call requests"]);
  });

  it("a large number gets its comma", () => {
    expect(visitLines({ last: { visits: 1234, requests: 0, members: 0 }, before: null, offersMembership: false, since: null })[0]).toBe("Last 7 days: 1,234 visits to your page · 0 call requests");
  });
});
