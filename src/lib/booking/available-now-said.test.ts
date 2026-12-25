import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AVAILABLE_NOW_WORDS } from "@/lib/home/available-now-words";
import { HOME_CALENDAR_WORDS } from "@/lib/home/home-calendar-words";
import { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { isRefusal } from "@/lib/home/refusal";
import { sentencesOf } from "@/lib/home/translated";
import { AREAS, type Area } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { AVAILABLE_NOW_REFUSALS } from "./available-now-refusals";
import { availableNowSaid, bookedSoonRefusal, switchRefusalSaid } from "./available-now-said";
import { AVAILABLE_NOW_TERMS } from "./available-now-terms";
import { NOW_WORDS } from "./now-words";
import { BookingError } from "./refused";

/**
 * What a host's "Available now" is refused with, what she agrees to by sliding it on, and what the website's slide
 * is handed (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3q). English is held to the letter.
 */
const NO = AVAILABLE_NOW_REFUSALS;
const source = (path: string) => readFileSync(path, "utf8");

describe("what switching Available now on is refused with", () => {
  it("each sentence reads in English as it was thrown before", () => {
    expect(NO).toEqual({
      notTakingCalls: "You are not taking calls at the moment, so you cannot be available now.",
      notApproved: "Your profile must be approved, with a calendar set up, before you can be available now.",
      noPayout: "Finish your payout setup before you can be available now.",
      callUnderWay: "You have a call under way. You can be available now when it is over.",
      bookedSoon: "You have a booked call at {time}. You can be available now after it.",
      outOfDate: "This page is out of date. Reload it, then try again.",
      outOfDateSwitch: "This page is out of date. Reload it, then switch on again.",
    });
  });

  it("is an area the server looks in for a refusal, and no other such area holds one of its sentences", () => {
    expect(refusalAreas()).toContain("available-now-refusals");
    const mine = new Set(sentencesOf(NO).map((one) => one.english));
    for (const area of refusalAreas().filter((one: Area) => one !== "available-now-refusals")) {
      for (const one of sentencesOf(AREAS[area])) expect(mine.has(one.english), `${area}.${one.name}`).toBe(false);
    }
  });

  it("a booked call soon: the hour is written in English as it always was", () => {
    const soon = new Date("2027-01-15T22:00:00Z");
    const refusal = bookedSoonRefusal(soon, "America/Los_Angeles");
    const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" }).format(soon);
    expect(time.replace(/\s/g, " ")).toBe("2:00 PM");
    expect(refusal).toBeInstanceOf(BookingError);
    expect(isRefusal(refusal, NO.bookedSoon)).toBe(true);
    expect(refusal.message).toBe(`You have a booked call at ${time}. You can be available now after it.`);
    expect(refusal.values.minute).toBe(14 * 60);
    expect(refusalSaid(refusal, "en")).toBe(refusal.message);
    expect(switchRefusalSaid(refusal, "en")).toBe(refusal.message);
    // No translation yet: English, with its English hour.
    expect(switchRefusalSaid(refusal, "de")).toBe(refusal.message);
  });

  it("a booked call soon, in a made-up translation: the hour stands where it puts it, written that language's way", () => {
    const refusal = bookedSoonRefusal(new Date("2027-01-15T22:00:00Z"), "America/Los_Angeles");
    expect(switchRefusalSaid(refusal, "de", "Um {time} hast du einen gebuchten Anruf. Danach kannst du jetzt erreichbar sein.")).toBe("Um 14:00 hast du einen gebuchten Anruf. Danach kannst du jetzt erreichbar sein.");
    // Another refusal of the switch is said as any refusal is.
    const under = new BookingError(NO.callUnderWay);
    expect(switchRefusalSaid(under, "de", "Um {time} …")).toBe(refusalSaid(under, "de"));
  });

  it("the switch throws these, and the addresses that catch them say them in the reader's language", () => {
    const now = source("src/lib/booking/now.ts");
    // (Nothing of the old words object, whose name ends the new one's.)
    expect(now).not.toMatch(/(?<!AVAILABLE_)NOW_WORDS/);
    expect(now).toContain("throw new BookingError(NO.callUnderWay)");
    expect(now).toContain("throw bookedSoonRefusal(soon, zone)");
    expect(source("src/app/api/host/now/route.ts")).toContain("switchRefusalSaid(error, language)");
    expect(source("src/app/api/bookings/[id]/answer/route.ts")).toContain("refusalSaid(error, language)");
    const door = source("src/app/api/app/now/[step]/route.ts");
    expect(door).toContain('refuseWith("not_valid", error, language)');
    expect(door).toContain("switchRefusalSaid(error, language)");
    expect(door).not.toContain("error.message");
  });
});

describe("what a host agrees to by sliding Available now on", () => {
  it("reads in English as it did behind the i", () => {
    expect(AVAILABLE_NOW_TERMS).toEqual({
      payAfterHost: "The customer pays after the call. If their card fails, the call ends and you are not paid for up to about an hour and a quarter of it.",
      payAfterHostFee: "The fixed card fee comes out of your share for each payment. A long call can be more than one payment.",
    });
  });

  it("is said by the server only: the phone apps do not carry it, nor what the switch is refused with", () => {
    const carried = source("mobile/src/lib/words.ts");
    expect(carried).toContain('"available-now": AVAILABLE_NOW_WORDS');
    // (Their names stand there in a comment that says so; neither file is read.)
    expect(carried).not.toMatch(/from "[^"]*available-now-(terms|refusals)"/);
    expect(carried).not.toMatch(/AVAILABLE_NOW_(TERMS|REFUSALS)/);
  });
});

describe("what the website's slide is handed", () => {
  it("in English: its own area, and the three words that stand elsewhere", () => {
    const said = availableNowSaid("en");
    expect(said.now).toBe(AVAILABLE_NOW_WORDS);
    expect([said.title, said.close, said.decline, said.comma]).toEqual(["Available now", "Close", "Decline", "{first}, {rest}"]);
    expect([said.title, said.close]).toEqual([HOST_CARD_WORDS.availableNow, HOME_CALENDAR_WORDS.close]);
    expect(said.payAfter).toEqual([AVAILABLE_NOW_TERMS.payAfterHost, AVAILABLE_NOW_TERMS.payAfterHostFee]);
    expect(said.language).toBe("en");
  });

  it("the old names still say the same English, for the check scripts", () => {
    expect([NOW_WORDS.title, NOW_WORDS.slide]).toEqual(["Available now", "Available now"]);
    expect(NOW_WORDS.notTakingCalls).toBe(NO.notTakingCalls);
    expect(NOW_WORDS.notApproved).toBe("To be available now, your profile must be approved and your calendar set up (at least one call length and some hours).");
    expect(NOW_WORDS.noPayout("app")).toBe("Finish your payout setup before you can be available now.");
    expect([NOW_WORDS.onHeading, NOW_WORDS.offHeading]).toEqual(["You are available now", "You are not available right now"]);
    expect(NOW_WORDS.requestsHeading(1)).toBe("Asking for a call now (1)");
    expect([NOW_WORDS.answerWithinBefore, NOW_WORDS.answerWithinAfter]).toEqual(["Answer within ", ". "]);
    expect(NOW_WORDS.declined).toBe("Declined. The customer has been told.");
    expect(NOW_WORDS.arrived).toEqual({ title: "A request for a call now", words: "Someone is asking for a call right now. You have 2 minutes to answer.", open: "Show it", later: "Later" });
  });

  it("the slide, the box and the keeper write no sentence of their own", () => {
    for (const file of ["src/components/now-slide.tsx", "src/components/now-requests-box.tsx", "src/components/now-keeper.tsx"]) {
      const text = source(file);
      expect(text, file).not.toMatch(/Test my connection|As a customer|minutes, free|Something went wrong|Could not reach/);
      // Only the words of blocking are still read from the old object (plans/171, part 4).
      expect((text.match(/NOW_WORDS\.\w+/g) ?? []).filter((one) => one !== "NOW_WORDS.blockAgain"), file).toEqual([]);
    }
  });
});
