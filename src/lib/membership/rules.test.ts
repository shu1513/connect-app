import { describe, expect, it } from "vitest";
import { DEADLINE_CUSHION_MS, TAKE_BEFORE_EXPIRY_MS } from "@/lib/payments/rules";
import { bookedTotalCents } from "@/lib/payments/pricing";
import { feeTermsFor, giveUpAt, holdTiming, isFrozen, lessTimeProblem, memberCallCents, minutesCovered, minutesHeld, partCallOf, HOST_CANCELLED_REASON, monthEnd, percentOffOf, monthEndReason, monthTotalCents, moreTimeOpen, moreTimeProblem, nextTryAt, offerProblem, onlyHostCancels, payBackReasonFor, resumeTerms, splitAtEnd, sumOfPlaces, timeWords, loweredMembers, offerMoneyOf } from "./rules";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const at = (iso: string) => new Date(iso);

describe("what a host can offer", () => {
  const ok = { pricePer15Cents: 750, includedMinutes: 120, regularPricePer15Cents: 1000 };
  it("accepts a member price up to the regular price, and time in half hours", () => {
    expect(offerProblem(ok)).toBeNull();
    expect(offerProblem({ ...ok, pricePer15Cents: 1000 })).toBeNull();
    expect(offerProblem({ ...ok, includedMinutes: 30 })).toBeNull();
    // Less time than her shortest call: a member could book nothing.
    expect(offerProblem({ ...ok, includedMinutes: 30, shortestCallMinutes: 60 })).toMatch(/Your shortest call is 60 minutes/);
    expect(offerProblem({ ...ok, includedMinutes: 60, shortestCallMinutes: 60 })).toBeNull();
    // The same for less time offered to a member who has more.
    expect(lessTimeProblem({ offeredMinutes: 30, minutesNow: 90, shortestCallMinutes: 60 })).toMatch(/Your shortest call is 60 minutes/);
    expect(lessTimeProblem({ offeredMinutes: 60, minutesNow: 90, shortestCallMinutes: 60 })).toBeNull();
    expect(lessTimeProblem({ offeredMinutes: 30, minutesNow: 90 })).toBeNull();
    expect(offerProblem({ ...ok, includedMinutes: 100 * 60 })).toBeNull();
  });
  it("refuses a member price above the regular price, or under the app's minimum", () => {
    expect(offerProblem({ ...ok, pricePer15Cents: 1001 })).toMatch(/more than your regular price/);
    expect(offerProblem({ ...ok, pricePer15Cents: 99 })).toMatch(/at least \$4\.00 per hour/);
    expect(offerProblem({ ...ok, pricePer15Cents: 100 })).toBeNull();
  });
  it("a month costs at most $400,000, which only a host with a top price of her own can reach (plans/48)", () => {
    // Everyone's highest price, for the longest time: exactly the ceiling, as before.
    expect(offerProblem({ pricePer15Cents: 100_000, includedMinutes: 100 * 60, regularPricePer15Cents: 100_000 })).toBeNull();
    // At $2,500 per 15 minutes, 40 hours are exactly the ceiling.
    const high = { pricePer15Cents: 250_000, includedMinutes: 40 * 60, regularPricePer15Cents: 250_000 };
    expect(offerProblem(high)).toBeNull();
    expect(offerProblem({ ...high, includedMinutes: 40 * 60 + 30 })).toBe("A month can cost up to $400,000.00. Choose less time, or a lower member price.");
    expect(offerProblem({ ...high, includedMinutes: 100 * 60 })).toMatch(/up to \$400,000\.00/);
    expect(offerProblem({ pricePer15Cents: 100_001, includedMinutes: 100 * 60, regularPricePer15Cents: 250_000 })).toMatch(/up to \$400,000\.00/);
  });
  it("refuses a host whose calls are free", () => {
    expect(offerProblem({ ...ok, regularPricePer15Cents: 0 })).toMatch(/free/);
  });
  it("refuses time outside 30 minutes to 100 hours, or not in half hours", () => {
    for (const includedMinutes of [0, 15, 45, 100 * 60 + 30]) expect(offerProblem({ ...ok, includedMinutes })).toMatch(/from the list/);
  });
  it("says how much cheaper a member's time is in whole percent, rounded down, and nothing when it is not cheaper", () => {
    expect(percentOffOf(750, 2500)).toBe(70);
    expect(percentOffOf(1000, 1500)).toBe(33);
    expect(percentOffOf(1499, 1500)).toBeNull();
    expect(percentOffOf(1500, 1500)).toBeNull();
    expect(percentOffOf(2000, 1500)).toBeNull();
    expect(percentOffOf(750, 0)).toBeNull();
  });
  it("works out the monthly amount exactly", () => {
    expect(monthTotalCents(750, 120)).toBe(6000);
    expect(monthTotalCents(599, 30)).toBe(1198);
  });
});

describe("a month's end", () => {
  it("is the same day and minute one calendar month later, in UTC", () => {
    expect(monthEnd(at("2026-11-14T09:30:15.250Z")).toISOString()).toBe("2026-12-14T09:30:15.250Z");
    expect(monthEnd(at("2026-12-15T23:59:00Z")).toISOString()).toBe("2027-01-15T23:59:00.000Z");
  });
  it("falls on the last day when the next month is shorter", () => {
    expect(monthEnd(at("2027-01-31T10:00:00Z")).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(monthEnd(at("2028-01-31T10:00:00Z")).toISOString()).toBe("2028-02-29T10:00:00.000Z");
    expect(monthEnd(at("2027-02-28T10:00:00Z")).toISOString()).toBe("2027-03-28T10:00:00.000Z");
    expect(monthEnd(at("2027-03-31T10:00:00Z")).toISOString()).toBe("2027-04-30T10:00:00.000Z");
  });
});

describe("first a hold, then the money", () => {
  const authorisedAt = at("2026-11-18T12:00:00Z");
  it("takes the money 72 hours and 3 minutes after the bank's time, and offers Cancel now for 72 hours", () => {
    const timing = holdTiming({ authorisedAt, holdExpiresAt: new Date(authorisedAt.getTime() + 7 * DAY) });
    expect(DEADLINE_CUSHION_MS).toBe(3 * 60_000);
    expect(timing.offeredUntil.getTime() - authorisedAt.getTime()).toBe(72 * HOUR);
    expect(timing.takeAt.getTime() - authorisedAt.getTime()).toBe(72 * HOUR + 3 * 60_000);
  });
  it("with a short hold, takes the money 12 hours before the hold ends and shows that moment as the last one for Cancel now", () => {
    const holdExpiresAt = new Date(authorisedAt.getTime() + 2 * DAY);
    const timing = holdTiming({ authorisedAt, holdExpiresAt });
    expect(timing.takeAt.getTime()).toBe(holdExpiresAt.getTime() - TAKE_BEFORE_EXPIRY_MS);
    expect(timing.offeredUntil.getTime()).toBe(timing.takeAt.getTime());
  });
});

describe("a monthly payment that fails", () => {
  const first = at("2026-11-18T12:00:00Z");
  it("is tried again 1, 3 and 5 days after the first failure, and then no more", () => {
    expect(nextTryAt(first, 1)!.getTime() - first.getTime()).toBe(1 * DAY);
    expect(nextTryAt(first, 2)!.getTime() - first.getTime()).toBe(3 * DAY);
    expect(nextTryAt(first, 3)!.getTime() - first.getTime()).toBe(5 * DAY);
    expect(nextTryAt(first, 4)).toBeNull();
  });
  it("is given up 7 days after the first failure", () => {
    expect(giveUpAt(first).getTime() - first.getTime()).toBe(7 * DAY);
  });
});

describe("the six places and the end of a month", () => {
  it("adds the six places up", () => {
    expect(sumOfPlaces({ freeCents: 1, setAsideCents: 2, usedCents: 3, expiredCents: 4, toPayBackCents: 5, paidBackCents: 6 })).toBe(21);
  });
  it("pays the host-caused part of free money back and lets the rest expire", () => {
    expect(splitAtEnd({ freeCents: 4500, hostCausedCents: 1500 })).toEqual({ expiredCents: 3000, payBackCents: 1500 });
    expect(splitAtEnd({ freeCents: 4500, hostCausedCents: 0 })).toEqual({ expiredCents: 4500, payBackCents: 0 });
    expect(splitAtEnd({ freeCents: 1000, hostCausedCents: 1000 })).toEqual({ expiredCents: 0, payBackCents: 1000 });
    // The host's hosting was stopped for missed calls during the month (plans/99): all of the unused money goes back.
    expect(splitAtEnd({ freeCents: 4500, hostCausedCents: 1500, hostCallsPausedAt: new Date("2027-03-08T10:40:00Z") })).toEqual({ expiredCents: 0, payBackCents: 4500 });
    expect(splitAtEnd({ freeCents: 0, hostCausedCents: 0, hostCallsPausedAt: new Date("2027-03-08T10:40:00Z") })).toEqual({ expiredCents: 0, payBackCents: 0 });
    expect(splitAtEnd({ freeCents: 4500, hostCausedCents: 0, hostCallsPausedAt: null })).toEqual({ expiredCents: 4500, payBackCents: 0 });
  });
  it("freezes a month whose dispute is open or lost, and not one that was won", () => {
    expect(isFrozen({ dispute: "open" })).toBe(true);
    expect(isFrozen({ dispute: "lost" })).toBe(true);
    expect(isFrozen({ dispute: "won" })).toBe(false);
    expect(isFrozen({ dispute: "none" })).toBe(false);
  });
  it("puts the month's fixed 30 cents on the first amount only", () => {
    const month = { feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, fixedFeePlaced: false };
    expect(feeTermsFor(month).fixedCents).toBe(30);
    expect(feeTermsFor({ ...month, fixedFeePlaced: true })).toEqual({ percentBps: 490, fixedCents: 0, foreignCardBps: 150 });
  });
});

describe("time in words", () => {
  it("writes hours and minutes out", () => {
    expect(timeWords(120)).toBe("2 hours");
    expect(timeWords(60)).toBe("1 hour");
    expect(timeWords(90)).toBe("1 hour 30 minutes");
    expect(timeWords(30)).toBe("30 minutes");
    expect(timeWords(0)).toBe("0 minutes");
  });
});

describe("an offer of less time", () => {
  it("must be at least 30 minutes, in half hours, and less than the member has now", () => {
    expect(lessTimeProblem({ offeredMinutes: 60, minutesNow: 120 })).toBeNull();
    expect(lessTimeProblem({ offeredMinutes: 30, minutesNow: 60 })).toBeNull();
    expect(lessTimeProblem({ offeredMinutes: 120, minutesNow: 120 })).toMatch(/less than the member has now/);
    expect(lessTimeProblem({ offeredMinutes: 150, minutesNow: 120 })).toMatch(/less than the member has now/);
    expect(lessTimeProblem({ offeredMinutes: 45, minutesNow: 120 })).toMatch(/steps of 30 minutes/);
    expect(lessTimeProblem({ offeredMinutes: 0, minutesNow: 120 })).toMatch(/at least 30 minutes/);
    // Her own button (plans/134): never below her membership's time; a cut in hours has no such floor.
    expect(lessTimeProblem({ offeredMinutes: 120, minutesNow: 240, lowestMinutes: 120 })).toBeNull();
    expect(lessTimeProblem({ offeredMinutes: 90, minutesNow: 240, lowestMinutes: 120 })).toBe("Offer at least 2 hours: that is your membership's time.");
    expect(lessTimeProblem({ offeredMinutes: 240, minutesNow: 240, lowestMinutes: 120 })).toMatch(/less than the member has now/);
  });
});

describe("a call paid partly with member time (plans/169)", () => {
  const emma = { memberPricePer15Cents: 1500, regularPricePer15Cents: 2000, shortestMinutes: 15 };
  it("uses the time left and puts the missing minutes on the card at the regular price", () => {
    // Sam has 10 minutes ($10.00) left; Emma's shortest call is 15 minutes at $20.00.
    expect(partCallOf({ ...emma, freeCents: 1000 })).toEqual({ lengthMinutes: 15, memberMinutes: 10, memberCents: 1000, cardMinutes: 5, cardCents: 667 });
  });
  it("takes whole minutes only: spare cents stay in the month and no minute is paid twice", () => {
    const parts = partCallOf({ ...emma, freeCents: 1099 });
    expect(parts).toEqual({ lengthMinutes: 15, memberMinutes: 10, memberCents: 1000, cardMinutes: 5, cardCents: 667 });
    expect(parts!.memberMinutes + parts!.cardMinutes).toBe(15);
  });
  it("is not offered when the time left covers her shortest call", () => {
    expect(partCallOf({ ...emma, freeCents: 1500 })).toBeNull();
    expect(partCallOf({ ...emma, freeCents: 4500 })).toBeNull();
  });
  it("is not offered for less than one whole minute, or with nothing left", () => {
    expect(partCallOf({ ...emma, freeCents: 99 })).toBeNull();
    expect(partCallOf({ ...emma, freeCents: 0 })).toBeNull();
  });
  it("is not offered when a part is under 50 cents", () => {
    // $6.00 per hour for members: 4 minutes are 40 cents.
    expect(partCallOf({ memberPricePer15Cents: 150, regularPricePer15Cents: 2000, shortestMinutes: 15, freeCents: 40 })).toBeNull();
    // 14 of 15 minutes from the month: the card's one minute at $20.00 per hour is 33 cents.
    expect(partCallOf({ memberPricePer15Cents: 500, regularPricePer15Cents: 500, shortestMinutes: 15, freeCents: 466 })).toBeNull();
  });
  it("works the same when the member price is the regular price", () => {
    expect(partCallOf({ memberPricePer15Cents: 2000, regularPricePer15Cents: 2000, shortestMinutes: 15, freeCents: 1334 })).toEqual({ lengthMinutes: 15, memberMinutes: 10, memberCents: 1333, cardMinutes: 5, cardCents: 667 });
  });
  it("is not offered by a host with no length", () => {
    expect(partCallOf({ ...emma, shortestMinutes: null, freeCents: 1000 })).toBeNull();
  });
  it("never sets aside more than the month has, for any rest and price", () => {
    for (const memberPrice of [500, 733, 1500, 2000]) {
      for (let free = 0; free <= 2100; free += 7) {
        const parts = partCallOf({ memberPricePer15Cents: memberPrice, regularPricePer15Cents: 2000, shortestMinutes: 15, freeCents: free });
        if (!parts) continue;
        expect(parts.memberCents).toBeLessThanOrEqual(free);
        expect(parts.memberMinutes + parts.cardMinutes).toBe(15);
        expect(parts.memberMinutes).toBeLessThan(15);
      }
    }
  });
});

describe("what a member's call sets aside", () => {
  it("is the member price for its length", () => {
    expect(memberCallCents(750, 30)).toBe(1500);
    expect(memberCallCents(750, 60)).toBe(3000);
  });
  it("is rounded down to a whole cent, so every minute shown can be booked", () => {
    // $20.00 per hour, 5 minutes: $1.666…
    expect(memberCallCents(500, 5)).toBe(166);
    // Six of them fit in a $10.00 month, with 4 cents left; the usual rounding would give $1.67 and only five would fit.
    expect(6 * memberCallCents(500, 5)).toBeLessThanOrEqual(1000);
    expect(bookedTotalCents(500, 5 * 60)).toBe(167);
  });
  it("is never more than the usual price of a call of that length", () => {
    for (const price of [500, 733, 750, 999, 1001]) {
      for (let minutes = 5; minutes <= 360; minutes += 5) expect(memberCallCents(price, minutes)).toBeLessThanOrEqual(bookedTotalCents(price, minutes * 60));
    }
  });
});

describe("how many minutes free money pays for", () => {
  it("is the longest length whose rounded-down price still fits", () => {
    expect(minutesCovered(4500, 750)).toBe(90);
    // $1.66 at $20.00 per hour: 5 minutes cost $1.666…, rounded down to $1.66, so they fit.
    expect(minutesCovered(166, 500)).toBe(5);
    expect(minutesCovered(165, 500)).toBe(4);
    expect(minutesCovered(0, 750)).toBe(0);
    expect(minutesCovered(4, 500)).toBe(0);
  });
  it("agrees with the price of a booking for every amount", () => {
    for (const price of [500, 733, 750, 999, 1750]) {
      for (let free = 0; free <= 6000; free += 7) {
        const minutes = minutesCovered(free, price);
        expect(memberCallCents(price, minutes)).toBeLessThanOrEqual(free);
        expect(memberCallCents(price, minutes + 1)).toBeGreaterThan(free);
      }
    }
  });
});

describe("the price and the time a member comes back with", () => {
  const offer = { pricePer15Cents: 900, includedMinutes: 60 };
  it("after an ordinary pause: the host's membership as it is on that day", () => {
    expect(resumeTerms({ pausedReason: "cancel_now", ownPricePer15Cents: 750, ownMinutes: 120 }, offer)).toEqual({ pricePer15Cents: 900, includedMinutes: 60, kept: false });
    expect(resumeTerms({ pausedReason: "payment", ownPricePer15Cents: 750, ownMinutes: 120 }, offer)).toEqual({ pricePer15Cents: 900, includedMinutes: 60, kept: false });
    expect(resumeTerms({ pausedReason: null, ownPricePer15Cents: 750, ownMinutes: 120 }, offer)).toEqual({ pricePer15Cents: 900, includedMinutes: 60, kept: false });
  });
  it("after every pause the member did not cause: her time of today, at the price they had", () => {
    for (const pausedReason of ["offer", "host", "offer_off", "no_room", "switch"]) {
      expect(resumeTerms({ pausedReason, ownPricePer15Cents: 750, ownMinutes: 240 }, offer)).toEqual({ pricePer15Cents: 750, includedMinutes: 60, kept: false, ownPrice: true });
    }
    for (const pausedReason of ["cancel_now", "member", "payment", "hold_lost", "card_step", null]) {
      expect(resumeTerms({ pausedReason, ownPricePer15Cents: 750, ownMinutes: 240 }, offer)).toEqual({ pricePer15Cents: 900, includedMinutes: 60, kept: false });
    }
  });
  it("after a pause that came from her offer of less time: her time of today, at the price they had, though the host has raised hers", () => {
    expect(resumeTerms({ pausedReason: "offer", ownPricePer15Cents: 750, ownMinutes: 240 }, offer)).toEqual({ pricePer15Cents: 750, includedMinutes: 60, kept: false, ownPrice: true });
    // Her price of today, where that is the lower one.
    expect(resumeTerms({ pausedReason: "offer", ownPricePer15Cents: 950, ownMinutes: 240 }, offer)).toEqual({ pricePer15Cents: 900, includedMinutes: 60, kept: false, ownPrice: true });
  });
  it("after a pause with an account: the time they had, at the price they had, though the host has raised hers", () => {
    expect(resumeTerms({ pausedReason: "account", ownPricePer15Cents: 750, ownMinutes: 120 }, offer)).toEqual({ pricePer15Cents: 750, includedMinutes: 120, kept: true });
    // The same after the host's hosting was stopped for missed calls (plans/99): the member did nothing.
    expect(resumeTerms({ pausedReason: "host_calls", ownPricePer15Cents: 750, ownMinutes: 120 }, offer)).toEqual({ pricePer15Cents: 750, includedMinutes: 120, kept: true });
  });
  it("and at the host's price of that day when she has lowered it: a member's price only ever goes down", () => {
    expect(resumeTerms({ pausedReason: "account", ownPricePer15Cents: 750, ownMinutes: 120 }, { pricePer15Cents: 600, includedMinutes: 60 })).toEqual({ pricePer15Cents: 600, includedMinutes: 120, kept: true });
  });
  it("a membership with no price or time of its own written on it gets the host's", () => {
    expect(resumeTerms({ pausedReason: "account", ownPricePer15Cents: null, ownMinutes: null }, offer)).toEqual({ pricePer15Cents: 900, includedMinutes: 60, kept: false });
  });
});

/**
 * Tom was a host in Sydney with a membership in Australian dollars; Mia agreed to A$80.00 per hour (2000) for
 * 2 hours a month. He moved to London, where only US dollars can be paid, and now offers US$15.00 (1500) for 1 hour
 * (plans/182-a-hosts-own-currency.md, part 11). Her 2000 and his 1500 are amounts in two moneys.
 */
describe("a member from before the money of the host's price changed", () => {
  const mia = { ownPricePer15Cents: 2000, ownMinutes: 120 };
  const usdOffer = { pricePer15Cents: 1500, includedMinutes: 60 };
  const anew = { pricePer15Cents: 1500, includedMinutes: 60, kept: false };

  it("resumes only anew, whatever paused her: his membership as it is today, never her own price or her own time", () => {
    for (const pausedReason of ["offer_off", "offer", "host", "no_room", "switch", "account", "host_calls", "payment", "cancel_now", "member", null]) {
      expect(resumeTerms({ ...mia, pausedReason }, usdOffer, false), String(pausedReason)).toEqual(anew);
    }
  });
  it("and not at her own number where that happens to be the lower one: A$10.00 is not US$10.00", () => {
    expect(resumeTerms({ pausedReason: "offer_off", ownPricePer15Cents: 1000, ownMinutes: 120 }, usdOffer, false)).toEqual(anew);
    expect(resumeTerms({ pausedReason: "account", ownPricePer15Cents: 1000, ownMinutes: 120 }, usdOffer, false)).toEqual(anew);
  });
  it("in one money everything is as it was, said or left out", () => {
    for (const pausedReason of ["offer_off", "account", "payment"]) {
      expect(resumeTerms({ ...mia, pausedReason }, usdOffer, true)).toEqual(resumeTerms({ ...mia, pausedReason }, usdOffer));
    }
    expect(resumeTerms({ ...mia, pausedReason: "offer_off" }, usdOffer)).toEqual({ pricePer15Cents: 1500, includedMinutes: 60, kept: false, ownPrice: true });
  });

  it("is never lowered to his new member price: on his first save in US dollars, and on every later one", () => {
    const paying = [{ id: "mia", own: 2000, minutes: 120, agreedIn: "aud" }];
    expect(loweredMembers(paying, 1500, "usd")).toEqual([]);
    expect(loweredMembers(paying, 100, "usd")).toEqual([]);
  });
  it("while a member who agreed in the money of today is lowered as always, beside her", () => {
    const paying = [
      { id: "mia", own: 2000, minutes: 120, agreedIn: "aud" },
      { id: "sam", own: 2000, minutes: 90, agreedIn: "usd" },
      { id: "ana", own: 1500, minutes: 60, agreedIn: "usd" },
      { id: "ben", own: 1200, minutes: 60, agreedIn: "usd" },
    ];
    expect(loweredMembers(paying, 1500, "usd")).toEqual([{ membershipId: "sam", fromPricePer15Cents: 2000, toPricePer15Cents: 1500, minutes: 90 }]);
  });
  it("and while Tom still lived in Sydney she was lowered like anyone, in Australian dollars", () => {
    expect(loweredMembers([{ id: "mia", own: 2000, minutes: 120, agreedIn: "aud" }], 1500, "aud")).toEqual([{ membershipId: "mia", fromPricePer15Cents: 2000, toPricePer15Cents: 1500, minutes: 120 }]);
  });
  it("a member with nothing agreed on record is lowered into no money", () => {
    expect(loweredMembers([{ id: "x", own: 2000, minutes: 60, agreedIn: null }], 1500, "usd")).toEqual([]);
  });
});

describe("the money a host's membership is offered in today", () => {
  it("is her offer's own while it is switched on", () => {
    expect(offerMoneyOf({ on: true, currency: "aud" }, "aud")).toBe("aud");
    expect(offerMoneyOf({ on: true, currency: "usd" }, "usd")).toBe("usd");
  });
  it("is the money of her price while it is off: Tom's old offer still says Australian dollars, and what he offers next is in US dollars", () => {
    expect(offerMoneyOf({ on: false, currency: "aud" }, "usd")).toBe("usd");
    expect(offerMoneyOf(null, "aud")).toBe("aud");
    expect(offerMoneyOf(undefined, "usd")).toBe("usd");
  });
  it("is the old offer's, then US dollars, for a host with no page", () => {
    expect(offerMoneyOf({ on: false, currency: "aud" }, null)).toBe("aud");
    expect(offerMoneyOf(null, null)).toBe("usd");
  });
});


describe("the words on what goes back at a month's end (plans/130)", () => {
  const cancelledByHost = { status: "closed_uncharged", bookedCents: 1500, chargedCents: null, refundedCents: 0, cancelledBy: "host" };
  const usedInFull = { status: "charged", bookedCents: 1500, chargedCents: 1500, refundedCents: 0, cancelledBy: null };

  it("says the host cancelled only when that is the whole of it", () => {
    expect(onlyHostCancels([cancelledByHost])).toBe(true);
    expect(onlyHostCancels([cancelledByHost, usedInFull])).toBe(true);
    // A member who cancelled in time, or late (charged in full), adds nothing that counts as the host's.
    expect(onlyHostCancels([cancelledByHost, { ...cancelledByHost, cancelledBy: "customer" }, { ...usedInFull, cancelledBy: "customer" }])).toBe(true);
    // A call just before the month's end whose time is still set aside is no part of what goes back at the end.
    expect(onlyHostCancels([cancelledByHost, { ...usedInFull, status: "held", chargedCents: null }])).toBe(true);
  });

  it("does not say it when anything else could be part of it, or when she cancelled nothing", () => {
    expect(onlyHostCancels([])).toBe(false);
    expect(onlyHostCancels([usedInFull])).toBe(false);
    // She was not in the room for all of a call.
    expect(onlyHostCancels([cancelledByHost, { ...usedInFull, chargedCents: 1000 }])).toBe(false);
    // Time given back after a call.
    expect(onlyHostCancels([cancelledByHost, { ...usedInFull, refundedCents: 500 }])).toBe(false);
    // Connect cancelled a call, or one was closed unused without being cancelled.
    expect(onlyHostCancels([cancelledByHost, { ...cancelledByHost, cancelledBy: "admin" }])).toBe(false);
    expect(onlyHostCancels([cancelledByHost, { ...cancelledByHost, cancelledBy: null }])).toBe(false);
    // A status nobody expects on a member's call.
    expect(onlyHostCancels([cancelledByHost, { ...usedInFull, status: "awaiting_payment", chargedCents: null }])).toBe(false);
  });

  it("the three reasons as they are written down, without the host's name", () => {
    expect(monthEndReason({ hostPaused: false, onlyCancelled: true })).toBe("The host cancelled the booking.");
    expect(monthEndReason({ hostPaused: false, onlyCancelled: false })).toBe("Time the host cancelled or was not there for, and that was not used again by the end of the month.");
    // A host who was not taking calls for part of the month: everything unused goes back, whatever she cancelled.
    expect(monthEndReason({ hostPaused: true, onlyCancelled: true })).toBe("The host was not taking calls for part of this month, so the time that was not used by its end goes back.");
  });

  it("the member reads her name, as he knows her on the day he reads it; every other reason is left as it is", () => {
    expect(payBackReasonFor(HOST_CANCELLED_REASON, "Maya")).toBe("Maya cancelled the booking.");
    // A host whose account is gone has no name left to show.
    expect(payBackReasonFor(HOST_CANCELLED_REASON, "your host")).toBe("Your host cancelled the booking.");
    expect(payBackReasonFor("Your membership ended, so the time you had not used is paid back.", "Maya")).toBe("Your membership ended, so the time you had not used is paid back.");
  });
});

describe("an offer of more time (plans/133)", () => {
  const sam = { offeredMinutes: 240, minutesNow: 120, pricePer15Cents: 750 };

  it("must be more than the member has, in half hours, up to 100 hours", () => {
    expect(moreTimeProblem(sam)).toBeNull();
    expect(moreTimeProblem({ ...sam, offeredMinutes: 150 })).toBeNull();
    expect(moreTimeProblem({ ...sam, offeredMinutes: 120 })).toMatch(/more than the member has now/);
    expect(moreTimeProblem({ ...sam, offeredMinutes: 90 })).toMatch(/more than the member has now/);
    expect(moreTimeProblem({ ...sam, offeredMinutes: 135 })).toMatch(/steps of 30 minutes/);
    expect(moreTimeProblem({ ...sam, offeredMinutes: 6000 })).toBeNull();
    expect(moreTimeProblem({ ...sam, offeredMinutes: 6030 })).toMatch(/up to 100 hours/);
    expect(moreTimeProblem({ ...sam, offeredMinutes: Number.NaN })).toMatch(/from the list/);
  });

  it("never makes a month dearer than a month may be, and never shorter than her shortest call", () => {
    // $2,500 per 15 minutes: 100 hours would be $1,000,000 a month.
    expect(moreTimeProblem({ offeredMinutes: 6000, minutesNow: 120, pricePer15Cents: 250_000 })).toMatch(/A month can cost up to/);
    expect(moreTimeProblem({ offeredMinutes: 60, minutesNow: 30, pricePer15Cents: 750, shortestCallMinutes: 90 })).toMatch(/Your shortest call is 90 minutes/);
  });

  const now = new Date("2026-12-20T12:00:00Z");
  const month = { id: "m1", status: "running", endsAt: new Date("2027-01-14T12:00:00Z") };
  const offered = { status: "active", currentMonthId: "m1", moreOfferId: "o1", moreOfferMonthId: "m1", moreOfferMinutes: 240 };

  it("is open while the month it was made in is the current one, has started and has not ended", () => {
    expect(moreTimeOpen(offered, month, now)).toBe(240);
    // Also while the month's amount is only held: the host may offer at any time.
    expect(moreTimeOpen(offered, { ...month, status: "held" }, now)).toBe(240);
    expect(moreTimeOpen(offered, month, month.endsAt)).toBeNull();
    expect(moreTimeOpen(offered, { ...month, status: "to_pay" }, now)).toBeNull();
    expect(moreTimeOpen(offered, { ...month, status: "given_up" }, now)).toBeNull();
    expect(moreTimeOpen(offered, null, now)).toBeNull();
  });

  it("is over with a new month, a pause, or no offer at all", () => {
    expect(moreTimeOpen({ ...offered, currentMonthId: "m2" }, { ...month, id: "m2" }, now)).toBeNull();
    expect(moreTimeOpen({ ...offered, status: "paused" }, month, now)).toBeNull();
    expect(moreTimeOpen({ ...offered, status: "unpaid" }, month, now)).toBeNull();
    expect(moreTimeOpen({ ...offered, moreOfferId: null, moreOfferMinutes: null }, month, now)).toBeNull();
  });

  it("a member holds the largest of this month's time, the next month's, and an open offer", () => {
    expect(minutesHeld({ monthMinutes: 120, ownMinutes: 120, moreOpen: null })).toBe(120);
    expect(minutesHeld({ monthMinutes: 120, ownMinutes: 120, moreOpen: 240 })).toBe(240);
    // After accepting more time: this month still has 2 hours, the next has 4.
    expect(minutesHeld({ monthMinutes: 120, ownMinutes: 240, moreOpen: null })).toBe(240);
    // After accepting less time: this month's 2 hours are still owed.
    expect(minutesHeld({ monthMinutes: 120, ownMinutes: 60, moreOpen: null })).toBe(120);
    expect(minutesHeld({ monthMinutes: null, ownMinutes: null, moreOpen: null })).toBe(0);
  });
});

describe("the limits are the same numbers in every money, written in the money of the host's price (plans/182, part 7)", () => {
  const ok = { pricePer15Cents: 750, includedMinutes: 120, regularPricePer15Cents: 1000 };
  const high = { pricePer15Cents: 250_000, includedMinutes: 40 * 60 + 30, regularPricePer15Cents: 250_000 };

  it("the lowest member price and the dearest month, for an offer", () => {
    expect(offerProblem({ ...ok, pricePer15Cents: 99, currency: "aud" })).toMatch(/at least A\$4\.00 per hour/);
    // A money whose unit is worth far less than a dollar has its own lowest price: 10 kronor, 25 koruna (plans/189).
    expect(offerProblem({ pricePer15Cents: 999, includedMinutes: 120, regularPricePer15Cents: 20_000, currency: "sek" })).toMatch(/at least SEK 40\.00 per hour/);
    expect(offerProblem({ pricePer15Cents: 1000, includedMinutes: 120, regularPricePer15Cents: 20_000, currency: "sek" })).toBeNull();
    expect(offerProblem({ pricePer15Cents: 2_499, includedMinutes: 120, regularPricePer15Cents: 50_000, currency: "czk" })).toMatch(/at least CZK 100\.00 per hour/);
    expect(offerProblem({ ...high, currency: "aud" })).toBe("A month can cost up to A$400,000.00. Choose less time, or a lower member price.");
    // US dollars, said or not said: as before.
    expect(offerProblem({ ...ok, pricePer15Cents: 99, currency: "usd" })).toBe(offerProblem({ ...ok, pricePer15Cents: 99 }));
    expect(offerProblem({ ...ok, pricePer15Cents: 99 })).toMatch(/at least \$4\.00 per hour/);
    expect(offerProblem({ ...high, currency: "usd" })).toBe("A month can cost up to $400,000.00. Choose less time, or a lower member price.");
    // The numbers do not move with the money.
    expect(offerProblem({ ...ok, currency: "aud" })).toBeNull();
  });

  it("the dearest month, for an offer of more time", () => {
    const more = { offeredMinutes: 60 * 60, minutesNow: 120, pricePer15Cents: 250_000 };
    expect(moreTimeProblem({ ...more, currency: "aud" })).toMatch(/A\$400,000\.00/);
    expect(moreTimeProblem(more)).toMatch(/(?<!A)\$400,000\.00/);
    expect(moreTimeProblem({ ...more, currency: "usd" })).toBe(moreTimeProblem(more));
  });
});
