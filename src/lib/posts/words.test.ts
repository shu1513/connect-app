import { describe, expect, it } from "vitest";
import { TEXT_POSTS } from "./text-rules";
import { callsSaid, INSIGHTS_ENGLISH, INSIGHTS_WORDS, showAllSaid, type InsightsSaid } from "@/lib/home/insights-words";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { sentencesOf, translated } from "@/lib/home/translated";
import { AREAS } from "@/words/areas";
import { INSIGHTS_WEB_WORDS } from "./insights-web-words";
import { INSIGHTS_MEMBERS_WORDS } from "./member-words";
import { countWords, earnedTotal, friendlyTime, RESULT_WORDS, TEXT_WORDS, totalSaid, totalsAbout, type TotalPart } from "./words";

// plans/144-text-posts-by-hosts.md, "The friendlier look (17 December 2026)".

describe("the grey words in the empty line", () => {
  it("ask her by her first name", () => {
    expect(TEXT_WORDS.boxEmpty("Hana")).toBe("What's new, Hana?");
  });
});

describe("the count beside \"Post\"", () => {
  it("says nothing while nothing is written", () => {
    expect(countWords(0)).toBeNull();
  });
  it("says how many characters are left once she has typed, in grey", () => {
    expect(countWords(1)).toEqual({ words: "499 left", red: false });
    expect(countWords(18)).toEqual({ words: "482 left", red: false });
    expect(countWords(479)).toEqual({ words: "21 left", red: false });
  });
  it("turns red from 20 left down", () => {
    expect(TEXT_POSTS.countRedFrom).toBe(20);
    expect(countWords(480)).toEqual({ words: "20 left", red: true });
    expect(countWords(499)).toEqual({ words: "1 left", red: true });
    expect(countWords(500)).toEqual({ words: "0 left", red: true });
  });
  it("says how many are too many past the end, in red", () => {
    expect(countWords(501)).toEqual({ words: "1 over", red: true });
    expect(countWords(503)).toEqual({ words: "3 over", red: true });
    expect(countWords(512)).toEqual({ words: "12 over", red: true });
  });
  it("counts against the number it is handed", () => {
    expect(countWords(5, 10)).toEqual({ words: "5 left", red: true });
    expect(countWords(12, 10)).toEqual({ words: "2 over", red: true });
  });
});

describe("when a post was written, in friendly words", () => {
  // Dates made from the calendar of the place the tests run in, so that "yesterday" is that place's yesterday.
  const now = new Date(2026, 11, 17, 15, 0, 0);
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;

  it("\"Just now\" in the first minute", () => {
    expect(friendlyTime(ago(0), now)).toBe("Just now");
    expect(friendlyTime(ago(59_000), now)).toBe("Just now");
  });
  it("\"Just now\" for a moment that has not come yet (two clocks that differ)", () => {
    expect(friendlyTime(ago(-90_000), now)).toBe("Just now");
  });
  it("whole minutes up to an hour", () => {
    expect(friendlyTime(ago(MINUTE), now)).toBe("1 minute ago");
    expect(friendlyTime(ago(5 * MINUTE + 40_000), now)).toBe("5 minutes ago");
    expect(friendlyTime(ago(59 * MINUTE + 59_000), now)).toBe("59 minutes ago");
  });
  it("whole hours up to a day, also across midnight", () => {
    expect(friendlyTime(ago(HOUR), now)).toBe("1 hour ago");
    expect(friendlyTime(ago(2 * HOUR + 30 * MINUTE), now)).toBe("2 hours ago");
    // 4 PM the day before, read at 3 PM: 23 hours, not "Yesterday".
    expect(friendlyTime(new Date(2026, 11, 16, 16, 0, 0), now)).toBe("23 hours ago");
  });
  it("\"Yesterday\" for a post older than a day that was written on the day before today", () => {
    expect(friendlyTime(new Date(2026, 11, 16, 15, 0, 0), now)).toBe("Yesterday");
    expect(friendlyTime(new Date(2026, 11, 16, 0, 0, 0), now)).toBe("Yesterday");
  });
  it("nothing from the day before yesterday on: the page writes the day", () => {
    expect(friendlyTime(new Date(2026, 11, 15, 23, 59, 59), now)).toBeNull();
    expect(friendlyTime(new Date(2026, 11, 10, 9, 0, 0), now)).toBeNull();
    expect(friendlyTime(new Date(2025, 11, 16, 15, 0, 0), now)).toBeNull();
  });
  it("just after midnight, a post of the evening two days back is not \"Yesterday\"", () => {
    const early = new Date(2026, 11, 17, 1, 0, 0);
    expect(friendlyTime(new Date(2026, 11, 15, 23, 0, 0), early)).toBeNull();
    expect(friendlyTime(new Date(2026, 11, 16, 0, 30, 0), early)).toBe("Yesterday");
    expect(friendlyTime(new Date(2026, 11, 16, 23, 0, 0), early)).toBe("2 hours ago");
  });
  it("\"Yesterday\" across the turn of a month and of a year", () => {
    expect(friendlyTime(new Date(2026, 10, 30, 8, 0, 0), new Date(2026, 11, 1, 12, 0, 0))).toBe("Yesterday");
    expect(friendlyTime(new Date(2026, 11, 31, 8, 0, 0), new Date(2027, 0, 1, 12, 0, 0))).toBe("Yesterday");
  });
});

describe("what the \"i\" at the end of the line over the graph says (plan 161, part 6)", () => {
  // (Each part with what kind of number it is and the number itself, since piece 3u of plans/171: the lines no
  // longer find a part by its English word.)
  const [talked, earned, members, aMonth]: TotalPart[] = [
    { kind: "talked", amount: "9 hours 30 minutes", word: "talked", value: 9.5 * 3600 },
    { kind: "earned", amount: "$897.75", word: "earned", value: 89775 },
    { kind: "members", amount: "12", word: "members", value: 12 },
    { kind: "aMonth", amount: "$480.00", word: "a month", value: 48000 },
  ];
  it("one line for each number on the line, in the line's own order, with her own numbers", () => {
    expect(totalsAbout([talked, earned, members, aMonth], 30, true)).toEqual([
      "Talked: 9 hours 30 minutes in your calls, members' calls included.",
      "Earned: $897.75 received in these 30 days, tips included, after fees.",
      "A month: your 12 members pay $480.00 each month, before fees.",
    ]);
  });
  it("says nothing of members to a host without one", () => {
    expect(totalsAbout([talked, earned], 30, true)).toEqual(["Talked: 9 hours 30 minutes in your calls.", "Earned: $897.75 received in these 30 days, tips included, after fees."]);
    expect(totalsAbout([earned], 30, true)).toEqual(["Earned: $897.75 received in these 30 days, tips included, after fees."]);
  });
  it("names tips only while they are switched on", () => {
    expect(totalsAbout([earned], 30, false)).toEqual(["Earned: $897.75 received in these 30 days, after fees."]);
  });
  it("says two moneys in the place of the one amount, each added up by itself (plans/182, part 12)", () => {
    // Tom's price was in Australian dollars and is in US dollars now: he earned, and his members pay, in both.
    const tomEarned = earnedTotal([{ currency: "usd", cents: 8000 }, { currency: "aud", cents: 4000 }])!;
    expect(tomEarned).toEqual({ kind: "earned", amount: "$80.00 + A$40.00", word: "earned", value: 8000, sums: [{ currency: "usd", cents: 8000 }, { currency: "aud", cents: 4000 }] });
    expect(totalSaid(tomEarned)).toEqual([{ bold: "$80.00 + A$40.00" }, " earned"]);
    const tomAMonth: TotalPart = { kind: "aMonth", amount: "$200.00 + A$100.00", word: "a month", value: 20000, sums: [{ currency: "usd", cents: 20000 }, { currency: "aud", cents: 10000 }] };
    expect(totalSaid(tomAMonth)).toEqual([{ bold: "$200.00 + A$100.00" }, " a month"]);
    expect(totalsAbout([tomEarned, members, tomAMonth], 30, false)).toEqual(["Earned: $80.00 + A$40.00 received in these 30 days, after fees.", "A month: your 12 members pay $200.00 + A$100.00 each month, before fees."]);
    expect(totalsAbout([tomEarned], 30, true)).toEqual(["Earned: $80.00 + A$40.00 received in these 30 days, tips included, after fees."]);
    // A host with US dollars alone: the part it always was, with her one sum beside it, and the same sentences.
    const usEarned = earnedTotal([{ currency: "usd", cents: 89775 }])!;
    expect(usEarned).toEqual({ ...earned, sums: [{ currency: "usd", cents: 89775 }] });
    expect(totalSaid(usEarned)).toEqual(totalSaid(earned));
    expect(totalsAbout([usEarned], 30, false)).toEqual(totalsAbout([earned], 30, false));
    // Never "$0.00 earned": no part at all for nothing, and a money that came to nothing is left out.
    expect([earnedTotal([]), earnedTotal([{ currency: "usd", cents: 0 }])]).toEqual([null, null]);
    expect(earnedTotal([{ currency: "usd", cents: 0 }, { currency: "aud", cents: 4000 }])?.amount).toBe("A$40.00");
  });
  it("her members and tips are two areas of their own, each sentence whole (plans/171, piece 4d)", () => {
    expect(AREAS["insights-members"]).toBe(INSIGHTS_MEMBERS_WORDS);
    expect(AREAS["insights-web"]).toBe(INSIGHTS_WEB_WORDS);
    expect(INSIGHTS_WEB_WORDS).toEqual({ aboutEarnedTips: "Earned: {amount} received in these {days, plural, one {# day} other {# days}}, tips included, after fees." });
    expect(sentencesOf(INSIGHTS_MEMBERS_WORDS).length).toBe(6);
    // Only the one sentence of "insights-web" names a tip (the apps' door says it only while tips are switched on for the apps): none of the members' sentences does.
    for (const one of sentencesOf(INSIGHTS_MEMBERS_WORDS)) expect(one.english).not.toMatch(/project|contribut|diary|\btips?\b|gift/i);
    // The parts on the line, as before: the amount to stand out, then its word.
    expect(totalSaid(members)).toEqual([{ bold: "12" }, " members"]);
    expect(totalSaid({ kind: "members", amount: "1", word: "member", value: 1 })).toEqual([{ bold: "1" }, " member"]);
    expect(totalSaid({ kind: "members", amount: "1,234", word: "members", value: 1234 })).toEqual([{ bold: "1,234" }, " members"]);
    expect(totalSaid(aMonth)).toEqual([{ bold: "$480.00" }, " a month"]);
    // What an old copy of the app writes after an amount, each what is left of its area's sentence.
    expect([RESULT_WORDS.members(1), RESULT_WORDS.members(12), RESULT_WORDS.aMonth]).toEqual(["member", "members", "a month"]);
  });

  it("a translated line is said in the order the translation has; one that waits is English whole", () => {
    // A made-up German of two of the member sentences and of the tips sentence, each in another order.
    const lengths = translated(LENGTH_WORDS, { hours: [LENGTH_WORDS.hours, "{hours, plural, one {# Stunde} other {# Stunden}}"], minutes: [LENGTH_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"] });
    const said: InsightsSaid = { ...INSIGHTS_ENGLISH, words: translated(INSIGHTS_WORDS, {}), lengths, language: "de" };
    const more = {
      members: translated(INSIGHTS_MEMBERS_WORDS, {
        members: [INSIGHTS_MEMBERS_WORDS.members, "{count, plural, one {Mitglied} other {Mitglieder}}: <b>{amount}</b>"],
        aboutAMonth: [INSIGHTS_MEMBERS_WORDS.aboutAMonth, "Im Monat, vor Gebühren: {amount} von {count, plural, one {deinem Mitglied} other {deinen # Mitgliedern}}."],
        aboutTalked: [INSIGHTS_MEMBERS_WORDS.aboutTalked, "Gesprochen, mit den Anrufen deiner Mitglieder: {amount}."],
      }),
      tips: translated(INSIGHTS_WEB_WORDS, { aboutEarnedTips: [INSIGHTS_WEB_WORDS.aboutEarnedTips, "Verdient, mit Trinkgeld, nach Gebühren: {amount} in diesen {days, plural, one {# Tag} other {# Tagen}}."] }),
    };
    expect(totalSaid(members, said, more)).toEqual(["Mitglieder: ", { bold: "12" }]);
    expect(totalSaid({ ...members, value: 1234 }, said, more)).toEqual(["Mitglieder: ", { bold: "1.234" }]);
    // "a month" has no German here: English, whole.
    expect(totalSaid(aMonth, said, more)).toEqual([{ bold: "$480.00" }, " a month"]);
    expect(totalsAbout([talked, earned, members, aMonth], 30, true, said, more)).toEqual([
      "Gesprochen, mit den Anrufen deiner Mitglieder: 9 Stunden 30 Minuten.",
      "Verdient, mit Trinkgeld, nach Gebühren: $897.75 in diesen 30 Tagen.",
      "Im Monat, vor Gebühren: $480.00 von deinen 12 Mitgliedern.",
    ]);
    // With the sentences still waiting, a German reader gets each line in English, the time she talked too.
    const waiting = { members: translated(INSIGHTS_MEMBERS_WORDS, {}), tips: translated(INSIGHTS_WEB_WORDS, {}) };
    expect(totalsAbout([talked, earned, members, aMonth], 30, true, said, waiting)).toEqual([
      "Talked: 9 hours 30 minutes in your calls, members' calls included.",
      "Earned: $897.75 received in these 30 days, tips included, after fees.",
      "A month: your 12 members pay $480.00 each month, before fees.",
    ]);
    expect(totalSaid({ ...members, value: 1234 }, said, waiting)).toEqual([{ bold: "1,234" }, " members"]);
    // The phone apps' door hands in no sentence about tips (it never reads that area): that one line is English there, as it always was.
    expect(totalsAbout([earned, members, aMonth], 30, true, said, { members: more.members })).toEqual(["Earned: $897.75 received in these 30 days, tips included, after fees.", "Im Monat, vor Gebühren: $480.00 von deinen 12 Mitgliedern."]);
  });

  it("one member \"pays\"; with members alone, only their line; with nothing on the line, nothing", () => {
    expect(totalsAbout([{ kind: "members", amount: "1", word: "member", value: 1 }, { kind: "aMonth", amount: "$40.00", word: "a month", value: 4000 }], 30, true)).toEqual(["A month: your member pays $40.00 each month, before fees."]);
    expect(totalsAbout([], 30, true)).toEqual([]);
  });
});

describe("\"People I talked with\" (part 7)", () => {
  it("is headed with the founder's words, not \"customers\"", () => {
    expect(INSIGHTS_WORDS.customers.title).toBe("People I talked with");
  });
  it("counts calls and people in words", () => {
    expect(callsSaid(1)).toBe("1 call");
    expect(callsSaid(9)).toBe("9 calls");
    expect(showAllSaid(23)).toBe("Show all 23");
  });
});
