import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only the refusals are tried here: everything that asks the database is covered by the check scripts.
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));
vi.mock("server-only", () => ({}));

import { isRefusal, isRefusalOf, Refusal } from "@/lib/home/refusal";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { say } from "@/lib/home/say";
import { markedEnglish } from "@/lib/home/translated";
import { MEMBERSHIP_REFUSALS } from "@/lib/membership/refusal-words";
import { lessTimeProblem, lessTimeWhy, timeWords } from "@/lib/membership/rules";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { CalendarError, CHANGED_MEANWHILE, LOOK_AGAIN } from "./calendar";
import { HOURS_REFUSALS } from "./hours-refusals";
import { filled, refusedFor } from "./hours-refused";
import { LENGTHS_MOST, MAX_LENGTH_MINUTES, MIN_LENGTH_MINUTES } from "./rules";

const NO = HOURS_REFUSALS;

describe("what saving a host's hours is refused with, in English, word for word (plans/171, part 3, piece 3l)", () => {
  it("the sentences that were written inside the library, to the letter", () => {
    expect([NO.zoneNotListed, NO.noticeNotListed, NO.horizonNotListed, NO.breakNotListed]).toEqual([
      "Choose your calendar's time zone from the list.",
      "Choose one of the listed notice periods.",
      "Choose how far ahead you can be booked from the list.",
      "Choose one of the listed breaks.",
    ]);
    expect([NO.chooseDay, NO.bothTimes, NO.endAfterStart]).toEqual(["Choose a day of the week.", "Enter both times, for example 18:00 and 21:00.", "The end must be later than the start. To go past midnight, add the rest on the next day."]);
    expect([NO.offBoth, NO.offEndAfterStart, NO.offOver, NO.offTooLong, NO.offTooMany]).toEqual([
      "Enter when your time off starts and ends.",
      "The end must be later than the start.",
      "That time off is already over.",
      "Time off can be up to a year long.",
      "You have a lot of time off saved. Remove some first.",
    ]);
    expect([NO.chooseForEach, NO.lessOnlyStarted, NO.monthJustEnded]).toEqual([
      "Choose for each member whether to keep them, offer less time or pause them after this month.",
      "Less time can only be offered to a member whose month has started and who has no open offer.",
      "This member's month has just ended, so less time can no longer be offered for it. Please look at the page again.",
    ]);
    expect([NO.signedOut, NO.otherAccount]).toEqual([
      "You are not signed in any more. Sign in again in another tab, then come back here and press Save.",
      "This browser is signed in to another account now, so nothing was saved. Load this page again to see that account's hours.",
    ]);
    expect([CHANGED_MEANWHILE, LOOK_AGAIN.members, LOOK_AGAIN.noCut]).toEqual([
      'Those hours were changed in the meantime. Please look at "Available hours" again.',
      "Something about your members changed while this page was open. Nothing was saved. Please look at it again.",
      'These hours were changed in the meantime, so there is nothing to choose for your members any more. Nothing was saved. Please look at "Available hours" again.',
    ]);
  });

  it("the ones with a number, a day or a length read as they always did", () => {
    expect(new CalendarError(NO.lengthsWrong, { min: MIN_LENGTH_MINUTES, max: MAX_LENGTH_MINUTES }).message).toBe("A call length is from 5 to 360 minutes.");
    expect(new CalendarError(NO.lengthsTooMany, { most: LENGTHS_MOST }).message).toBe("Offer up to 3 call lengths.");
    for (let weekday = 1; weekday <= 7; weekday++) {
      const day = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][weekday - 1];
      expect(new CalendarError(NO.hoursOverlap, filled.weekday(weekday)).message).toBe(`Those hours overlap hours you already have on ${day}. Nothing was saved.`);
      expect(new CalendarError(NO.hoursTooMany, filled.weekday(weekday)).message).toBe(`That is a lot of separate hours for ${day}. Remove some first. Nothing was saved.`);
    }
    expect(new CalendarError(NO.dayOverlap, filled.date("2026-12-21")).message).toBe("Two of the hours on Monday, December 21 overlap. Nothing was saved.");
    expect(new CalendarError(NO.dayTooMany, filled.date("2026-12-19")).message).toBe("That is a lot of separate hours for Saturday, December 19. Remove some first. Nothing was saved.");
    // The two about her members' time, as the library glued them until this piece: with `timeWords`, for a few lengths.
    for (const [needed, offered] of [[120, 60], [90, 30], [600, 585], [30, 0]]) {
      expect(new CalendarError(NO.membersNoFit, filled.room(needed, offered)).message).toBe(
        `Your members' time would no longer fit: for their next months they need ${timeWords(needed)} a month, and these hours would offer ${timeWords(offered)}. Choose for each member whether to keep them, offer less time or pause them after this month.`,
      );
      expect(new CalendarError(NO.keptTooMuch, filled.room(needed, offered)).message).toBe(`The members you keep need ${timeWords(needed)} a month, and these hours offer ${timeWords(offered)}. Pause more members, or offer less time.`);
    }
    expect(new CalendarError(NO.membersNoFit, filled.room(120, 90)).message).toContain("they need 2 hours a month, and these hours would offer 1 hour 30 minutes.");
  });

  it("a membership's own rule, refused while her hours are saved, carries that rule's sentence and goes the same way (plans/171, piece 4d)", () => {
    // What `saveCut` throws for an offer of less time that a membership's rules refuse: the sentence with its blanks, its message the English it always was.
    const facts = { offeredMinutes: 30, minutesNow: 90, shortestCallMinutes: 60 };
    const why = lessTimeWhy(facts)!;
    const thrown = new CalendarError(why.sentence, why.values);
    expect(thrown.message).toBe(lessTimeProblem(facts));
    expect(isRefusal(thrown, MEMBERSHIP_REFUSALS.shortestCallOffer)).toBe(true);
    // Whoever catches it asks `refusedFor`, which hands a refusal that is none of her hours' on to the membership's own writer of lengths.
    expect(readFileSync("src/lib/booking/hours-refused.ts", "utf8")).toContain("if (!name) return membershipRefusedFor(error, language);");
    expect(refusedFor(thrown, "en")).toBe(thrown);
    // The sentence still waits for its translation: a German reader gets it in English, whole.
    expect(refusalSaid(refusedFor(thrown, "de"), "de")).toBe(lessTimeProblem(facts));
    const least = lessTimeWhy({ offeredMinutes: 90, minutesNow: 240, lowestMinutes: 120 })!;
    expect(refusalSaid(refusedFor(new CalendarError(least.sentence, least.values), "de"), "de")).toBe("Offer at least 2 hours: that is your membership's time.");
    // And it stands in the membership's area of refusals only.
    expect(Object.values(NO)).not.toContain(why.sentence);
  });

  it("the library, the page's steps and the door throw and say them from the area, and write none themselves", () => {
    const library = readFileSync("src/lib/booking/calendar.ts", "utf8");
    // Every refusal of the library names an entry (or a refusal's sentence handed in); the one that is a membership's own rule carries that rule's sentence and its blanks (plans/171, part 4, piece 4d).
    const thrown = [...library.matchAll(/new CalendarError\(([^)\s,]+)/g)].map((found) => found[1]);
    expect(thrown.length).toBeGreaterThan(40);
    expect(thrown.filter((what) => !what.startsWith("NO.") && !["CHANGED_MEANWHILE", "LOOK_AGAIN.noCut", "LOOK_AGAIN.members", "options.unseen", "refused.sentence"].includes(what))).toEqual([]);
    expect(library).toContain("if (refused) throw new CalendarError(refused.sentence, refused.values);");
    expect(library).not.toContain("plans/171, part 4");
    const actions = readFileSync("src/app/host/calendar/actions.ts", "utf8");
    expect(actions).toContain("if (error instanceof CalendarError) return refusalSaid(refusedFor(error, language), language);");
    // Which refusal closes the step for her members is asked of the refusal, never of its words.
    expect(actions).toContain("isRefusalOf(error, [LOOK_AGAIN.members, LOOK_AGAIN.noCut, CHANGED_MEANWHILE])");
    expect(actions).not.toContain("refused ===");
    const address = readFileSync("src/app/api/app/hosting/calendar/[step]/route.ts", "utf8");
    expect(address).toContain('if (error instanceof CalendarError) return refuseWith("not_valid", refusedFor(error, asked.language), asked.language);');
    expect(address).toContain('words(asked.language, "hours-refusals").wentWrongApp');
    expect(readFileSync("src/lib/app-door/calendar.ts", "utf8")).not.toMatch(/new CalendarError\(["`']/);
  });

  it("a refusal knows which one it is", () => {
    const error = new CalendarError(LOOK_AGAIN.noCut);
    expect(isRefusal(error, NO.lookAgainNoCut)).toBe(true);
    expect(isRefusalOf(error, [LOOK_AGAIN.members, LOOK_AGAIN.noCut, CHANGED_MEANWHILE])).toBe(true);
    expect(isRefusalOf(new CalendarError(NO.hoursGone), [LOOK_AGAIN.members, LOOK_AGAIN.noCut, CHANGED_MEANWHILE])).toBe(false);
  });

  it("the area is one made for refusals, and no sentence of it stands in another such area", () => {
    expect(AREAS["hours-refusals"]).toBe(NO);
    expect(refusalAreas()).toContain("hours-refusals");
    const mine = new Set<string>(Object.values(NO));
    expect(mine.size).toBe(Object.values(NO).length);
    for (const area of refusalAreas()) {
      if (area === "hours-refusals") continue;
      expect(Object.values(AREAS[area] as Record<string, unknown>).filter((one) => typeof one === "string" && mine.has(one)), area).toEqual([]);
    }
  });
});

describe("a refusal of her hours, said to a reader of another language", () => {
  // A made-up translation, with the blanks in another order.
  const made = {
    ...NO,
    hoursOverlap: "Am {weekday} hast du schon Zeiten, die sich damit überschneiden. Nichts wurde gespeichert.",
    dayTooMany: "Für {date} sind das viele einzelne Zeiten.",
    keptTooMuch: "Diese Zeiten bieten {offered}; die Mitglieder, die du behältst, brauchen {needed} im Monat.",
  } as unknown as typeof NO;
  const lengths = { hours: "{hours, plural, one {# Stunde} other {# Stunden}}", minutes: "{minutes, plural, one {# Minute} other {# Minuten}}", both: "{hours} {minutes}", days: LENGTH_WORDS.days } as unknown as typeof LENGTH_WORDS;
  const said = { refusals: made, lengths };
  const inGerman = (error: Refusal, name: keyof typeof NO) => say(made[name] as string, refusedFor(error, "de", said).values, "de");

  it("the day and the length in its blanks are written her way", () => {
    expect(inGerman(new CalendarError(NO.hoursOverlap, filled.weekday(3)), "hoursOverlap")).toBe("Am Mittwoch hast du schon Zeiten, die sich damit überschneiden. Nichts wurde gespeichert.");
    expect(inGerman(new CalendarError(NO.dayTooMany, filled.date("2026-12-21")), "dayTooMany")).toBe("Für Montag, 21. Dezember sind das viele einzelne Zeiten.");
    expect(inGerman(new CalendarError(NO.keptTooMuch, filled.room(120, 90)), "keptTooMuch")).toBe("Diese Zeiten bieten 1 Stunde 30 Minuten; die Mitglieder, die du behältst, brauchen 2 Stunden im Monat.");
  });

  it("an English reader, a sentence that still waits, and any other refusal get the refusal as it came", () => {
    const error = new CalendarError(NO.hoursOverlap, filled.weekday(3));
    expect(refusedFor(error, "en", said)).toBe(error);
    // Waiting for its translation: English, marked as such, with the English day in it.
    const waiting = { refusals: { ...NO, hoursOverlap: markedEnglish(NO.hoursOverlap) } as unknown as typeof NO, lengths };
    expect(refusedFor(error, "de", waiting)).toBe(error);
    // As the areas stand on the disk today (nothing of this area is translated), a German reader reads the English, whole.
    expect(refusalSaid(refusedFor(error, "de"), "de")).toBe("Those hours overlap hours you already have on Wednesday. Nothing was saved.");
    const plain = new CalendarError(NO.hoursGone);
    expect(refusedFor(plain, "de", said)).toBe(plain);
    const other = new Refusal("Nobody has moved this sentence yet.");
    expect(refusedFor(other, "de", said)).toBe(other);
  });
});
