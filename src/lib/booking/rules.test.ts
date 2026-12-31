import { describe, expect, it } from "vitest";
import { canMakeCalls, isOrdinaryRequest, mayBeAsked, isUuid, movedKeyPart, newRequestKey, REQUEST_KEY_LIFE_MS, requestKeyLives, requestKeyMadeAt, AFTER_CALL_MINUTES, BREAK_CHOICES_MINUTES, takenUntil, answerDeadline, canMoveBooking, cardReminderDue, DEFAULT_LENGTHS, earliestStartFor, firstLength, latestRequestAt, isLength, LENGTHS_MOST, lengthsFromEnds, MAX_LENGTH_MINUTES, MIN_LENGTH_MINUTES, threeLengths, lengthWords, lengthsTyped, readLengths } from "./rules";
import { ANSWER_BEFORE_START_MS, KEPT, KEPT_LEAD_MINUTES, keptBookableUntil, keptStartBookable, NOTICE_CHOICES_MINUTES, noticeWords, PAY, payByAtAsking, payByAtYes, proposalExpiresAt, PROPOSAL_HOURS, SHORTEST_NOTICE_MINUTES, touches } from "./rules";
import { OPEN_EARLY_SECONDS } from "@/lib/calls";
import { MAX_HOLD_BEFORE_START_MS } from "@/lib/payments/rules";

const S = new Date("2026-11-10T20:00:00Z");
const hoursBefore = (date: Date, hours: number) => new Date(date.getTime() - hours * 3_600_000);

const minutesBefore = (date: Date, minutes: number) => new Date(date.getTime() - minutes * 60_000);

describe("payByAtYes: when the money must be held (plans/101, rule 3)", () => {
  // Hana's call is at 3:00 PM.
  const at = (clock: string) => new Date(`2026-12-10T${clock}:00Z`);
  const start = at("15:00");

  it("a yes 2 days or more ahead: until 24 hours before the start (the founder's rule of 19 November)", () => {
    expect(payByAtYes({ startsAt: S, at: hoursBefore(S, 48) })).toEqual(hoursBefore(S, 24));
    expect(payByAtYes({ startsAt: S, at: hoursBefore(S, 200) })).toEqual(hoursBefore(S, 24));
  });

  it("a yes 30 hours before: 24 hours, so until 6 hours before", () => {
    expect(payByAtYes({ startsAt: S, at: hoursBefore(S, 30) })).toEqual(hoursBefore(S, 6));
  });

  it("a yes 22 hours or 4 hours before: until 1 hour before", () => {
    expect(payByAtYes({ startsAt: S, at: hoursBefore(S, 22) })).toEqual(hoursBefore(S, 1));
    expect(payByAtYes({ startsAt: S, at: hoursBefore(S, 4) })).toEqual(hoursBefore(S, 1));
    // A yes at 5:10 PM for 3:00 PM the next day: 2:00 PM that day.
    expect(payByAtYes({ startsAt: new Date("2026-12-11T15:00:00Z"), at: at("17:10") })).toEqual(new Date("2026-12-11T14:00:00Z"));
  });

  it("so close that this would leave less than 15 minutes: 15 minutes, and never past the start", () => {
    expect(payByAtYes({ startsAt: start, at: at("14:30") })).toEqual(at("14:45"));
    expect(payByAtYes({ startsAt: start, at: at("14:54") })).toEqual(start);
    expect(payByAtYes({ startsAt: start, at: at("13:50") })).toEqual(at("14:05"));
    // A whole second, cut off downwards: Stripe dates a bank's approval to the second only, so a card approved in
    // the fraction of a second after a moment with such a fraction on it would have counted.
    expect(payByAtYes({ startsAt: start, at: new Date(at("14:30").getTime() + 400) })).toEqual(at("14:45"));
    // 75 minutes before: the two ways meet (1 hour before the start is 15 minutes after the yes).
    expect(payByAtYes({ startsAt: start, at: at("13:45") })).toEqual(at("14:00"));
  });

  it("a yes just before and just after \"2 days before the start\" gives moments a second apart, not hours", () => {
    const second = 1000;
    const before = payByAtYes({ startsAt: S, at: new Date(hoursBefore(S, 48).getTime() - second) });
    const after = payByAtYes({ startsAt: S, at: new Date(hoursBefore(S, 48).getTime() + second) });
    expect(before).toEqual(hoursBefore(S, 24));
    expect(after.getTime() - before.getTime()).toBe(second);
  });

  it("is never after the start, never before the yes, and never moves earlier for a later yes", () => {
    let last = 0;
    for (let minutes = 60 * 72; minutes >= 5; minutes -= 7) {
      const yes = minutesBefore(S, minutes);
      const by = payByAtYes({ startsAt: S, at: yes });
      expect(by.getTime()).toBeLessThanOrEqual(S.getTime());
      expect(by.getTime()).toBeGreaterThan(yes.getTime());
      expect(by.getTime()).toBeGreaterThanOrEqual(last);
      last = by.getTime();
    }
  });

  it("the card is tried at the moment the money code may first hold it: 2 days before the start", () => {
    expect(PAY.triedBeforeStartMs).toBe(MAX_HOLD_BEFORE_START_MS);
  });
});

describe("payByAtAsking: what the asking page can promise before the yes", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const ahead = (hours: number, minutes = 0) => new Date(now.getTime() + hours * 3_600_000 + minutes * 60_000);

  it("more than 3 days ahead the yes always comes 2 days or more before: the moment itself, 24 hours before", () => {
    expect(payByAtAsking({ startsAt: ahead(72), now })).toEqual({ kind: "day_before", until: ahead(48) });
    expect(payByAtAsking({ startsAt: ahead(200), now })).toEqual({ kind: "day_before", until: ahead(176) });
    // And whatever the moment of the yes, within her 24 hours to answer, that is what the yes writes down.
    for (const yesAfterHours of [0, 5, 24]) expect(payByAtYes({ startsAt: ahead(72), at: ahead(yesAfterHours) })).toEqual(ahead(48));
  });

  it("closer than that: 24 hours, but no later than 1 hour before", () => {
    expect(payByAtAsking({ startsAt: ahead(71, 59), now })).toEqual({ kind: "a_day" });
    expect(payByAtAsking({ startsAt: ahead(1, 15), now })).toEqual({ kind: "a_day" });
  });

  it("less than 75 minutes ahead: the 15 minutes", () => {
    expect(payByAtAsking({ startsAt: ahead(1, 14), now })).toEqual({ kind: "close" });
    expect(payByAtAsking({ startsAt: ahead(0, 10), now })).toEqual({ kind: "close" });
  });
});

describe("cardReminderDue", () => {
  const payBy = hoursBefore(S, 24);
  const due = (nowHoursBeforeCutoff: number, failedHoursBeforeCutoff: number) =>
    cardReminderDue({ now: hoursBefore(payBy, nowHoursBeforeCutoff), payBy, holdFailedAt: hoursBefore(payBy, failedHoursBeforeCutoff) });

  it("is due from 12 hours before the cut-off, for a card that failed 2 days before the call", () => {
    expect(due(12.01, 24)).toBe(false);
    expect(due(12, 24)).toBe(true);
    expect(due(1, 24)).toBe(true);
  });

  it("is never due at or after the cut-off", () => {
    expect(due(0, 24)).toBe(false);
    expect(due(-1, 24)).toBe(false);
  });

  it("waits 6 hours after the first email when the card failed late", () => {
    expect(due(12, 14)).toBe(false);
    expect(due(8.01, 14)).toBe(false);
    expect(due(8, 14)).toBe(true);
  });

  it("is never due for a card that failed in the last 6 hours before the cut-off", () => {
    for (const hours of [5.5, 3, 0.5]) expect(due(hours, 6)).toBe(false);
    expect(due(0.01, 6)).toBe(false);
  });
});

describe("how late a time can be asked for (plans/101, rule 1)", () => {
  it("the choices: 10 minutes, 1 hour, 4 hours, 1 day, 2 days, 3 days", () => {
    expect([...NOTICE_CHOICES_MINUTES]).toEqual([10, 60, 240, 1440, 2880, 4320]);
    expect(NOTICE_CHOICES_MINUTES.map(noticeWords)).toEqual(["10 minutes", "1 hour", "4 hours", "1 day", "2 days", "3 days"]);
    expect(SHORTEST_NOTICE_MINUTES).toBe(10);
  });

  it("until the host's notice before the start, the same for a paid and a free call", () => {
    expect(latestRequestAt({ startsAt: S, noticeMinutes: 10 })).toEqual(minutesBefore(S, 10));
    expect(latestRequestAt({ startsAt: S, noticeMinutes: 1440 })).toEqual(hoursBefore(S, 24));
    expect(latestRequestAt({ startsAt: S, noticeMinutes: 4320 })).toEqual(hoursBefore(S, 72));
  });

  it("nobody can ask for a time less than 10 minutes ahead, whatever the calendar says", () => {
    expect(latestRequestAt({ startsAt: S, noticeMinutes: 0 })).toEqual(minutesBefore(S, 10));
    expect(latestRequestAt({ startsAt: S, noticeMinutes: 3 })).toEqual(minutesBefore(S, 10));
  });

  it("agrees with earliestStartFor", () => {
    const now = new Date("2026-11-01T00:00:00Z");
    for (const noticeMinutes of [0, ...NOTICE_CHOICES_MINUTES]) {
      const earliest = earliestStartFor({ now, noticeMinutes });
      expect(latestRequestAt({ startsAt: earliest, noticeMinutes })).toEqual(now);
    }
    // 2:50 PM is the last moment for 3:00 PM.
    expect(earliestStartFor({ now: new Date("2026-12-10T14:50:00Z"), noticeMinutes: 10 })).toEqual(new Date("2026-12-10T15:00:00Z"));
  });
});

describe("answerDeadline: until when the host can answer (plans/101, rule 2)", () => {
  it("is 24 hours after the request when the call is far away", () => {
    expect(answerDeadline({ startsAt: S, requestedAt: hoursBefore(S, 200) })).toEqual(hoursBefore(S, 176));
  });

  it("is never later than 5 minutes before the start, when the room opens", () => {
    expect(answerDeadline({ startsAt: S, requestedAt: hoursBefore(S, 20) })).toEqual(minutesBefore(S, 5));
    // Sam asks at 2:15 PM for 3:00 PM: Hana can answer until 2:55 PM.
    expect(answerDeadline({ startsAt: new Date("2026-12-10T15:00:00Z"), requestedAt: new Date("2026-12-10T14:15:00Z") })).toEqual(new Date("2026-12-10T14:55:00Z"));
    expect(ANSWER_BEFORE_START_MS).toBe(OPEN_EARLY_SECONDS * 1000);
  });

  it("always leaves the host at least 5 minutes when the request is sent in time", () => {
    for (const noticeMinutes of NOTICE_CHOICES_MINUTES) {
      const requestedAt = latestRequestAt({ startsAt: S, noticeMinutes });
      expect(answerDeadline({ startsAt: S, requestedAt }).getTime() - requestedAt.getTime()).toBeGreaterThanOrEqual(5 * 60_000);
    }
  });

  it("a yes inside that time always gets a time to pay by that is not over", () => {
    for (const askedMinutesBefore of [10, 11, 30, 60, 600, 6000]) {
      const requestedAt = minutesBefore(S, askedMinutesBefore);
      const lastYes = new Date(answerDeadline({ startsAt: S, requestedAt }).getTime() - 1);
      expect(payByAtYes({ startsAt: S, at: lastYes }).getTime()).toBeGreaterThan(lastYes.getTime());
    }
  });
});

describe("stages", () => {
  it("only lets a waiting request be answered, and only an accepted one be cancelled", () => {
    expect(canMoveBooking("waiting", "accepted")).toBe(true);
    expect(canMoveBooking("waiting", "passed_over")).toBe(true);
    expect(canMoveBooking("accepted", "cancelled")).toBe(true);
    expect(canMoveBooking("card", "accepted")).toBe(false);
    expect(canMoveBooking("ran_out", "accepted")).toBe(false);
    expect(canMoveBooking("declined", "waiting")).toBe(false);
    expect(canMoveBooking("accepted", "declined")).toBe(false);
  });
  it("a member's booking that waits for its month's payment can only be booked or end", () => {
    expect(canMoveBooking("paying", "accepted")).toBe(true);
    expect(canMoveBooking("paying", "ran_out")).toBe(true);
    expect(canMoveBooking("paying", "waiting")).toBe(false);
    expect(canMoveBooking("paying", "card")).toBe(false);
    expect(canMoveBooking("card", "paying")).toBe(false);
    expect(canMoveBooking("ran_out", "paying")).toBe(false);
  });
});

describe("lengthsTyped", () => {
  it("reads the boxes of her call lengths as numbers, and leaves an empty box out (plans/198)", () => {
    expect(lengthsTyped(["15", " 30 ", "", "60"])).toEqual([15, 30, 60]);
    // Every box cleared: no length, which is refused where they are saved. A wrong one stays, to be refused there too.
    expect(lengthsTyped(["", " "])).toEqual([]);
    expect(lengthsTyped(["abc", "7.5"])).toEqual([NaN, 7.5]);
  });
});

describe("readLengths", () => {
  it("keeps only what is a length, once each, in order", () => {
    expect(readLengths("60,15,15,abc")).toEqual([15, 60]);
    // A whole number of minutes from 5 minutes to 6 hours, which she types: 7 and 16 are lengths. Nothing shorter, longer, or not whole.
    expect(readLengths("0,1,4,5,365,3.5")).toEqual([5]);
    expect(readLengths("7,16,360")).toEqual([7, 16, 360]);
    expect(readLengths("")).toEqual([]);
    expect(readLengths(",,")).toEqual([]);
  });
  it("reads a longer list, from when a host offered every step between two ends, as three: the shortest, the longest, and the one closest to 30 minutes", () => {
    expect(readLengths("15,20,25,30,35,40,45,50,55,60")).toEqual([15, 30, 60]);
    expect(readLengths(Array.from({ length: 36 }, (_, i) => (i + 1) * 5).join(","))).toEqual([5, 30, 180]);
    // The one closest to 30 minutes is her shortest, or her longest: two lengths.
    expect(readLengths("30,35,40,45,50,55,60")).toEqual([30, 60]);
    expect(readLengths("5,10,15,20")).toEqual([5, 20]);
    // Two equally close: the shorter one.
    expect(readLengths("10,25,35,90")).toEqual([10, 25, 90]);
    // A list ticked before that, of more than three.
    expect(readLengths("5,10,15,30,45,60")).toEqual([5, 30, 60]);
  });
});

describe("the lengths a host can offer", () => {
  it("a length is a whole number of minutes from 5 to 360, and she offers at most three", () => {
    expect([MIN_LENGTH_MINUTES, MAX_LENGTH_MINUTES, LENGTHS_MOST]).toEqual([5, 360, 3]);
    for (const good of [5, 6, 16, 30, 135, 360]) expect(isLength(good), String(good)).toBe(true);
    for (const bad of [0, 4, 361, 12.5, NaN, Infinity, -30, "30", null, undefined]) expect(isLength(bad), String(bad)).toBe(false);
  });
  it("three or fewer are left as they are, in order and once each", () => {
    expect(threeLengths([60, 15, 30])).toEqual([15, 30, 60]);
    expect(threeLengths([16, 16])).toEqual([16]);
    expect(threeLengths([])).toEqual([]);
    expect(threeLengths([5, 16, 135, 360])).toEqual([5, 16, 360]);
  });
  it("an installed app's shortest and longest become the two ends and the step closest to 30 minutes between them", () => {
    expect(lengthsFromEnds(15, 60)).toEqual([15, 30, 60]);
    expect(lengthsFromEnds(45, 45)).toEqual([45]);
    expect(lengthsFromEnds(45, 50)).toEqual([45, 50]);
    expect(lengthsFromEnds(5, 360)).toEqual([5, 30, 360]);
    // An end she typed on the website, which the old lists do not have, is still an end.
    expect(lengthsFromEnds(16, 90)).toEqual([16, 30, 90]);
    // The step closest to 30 minutes is her shortest: two lengths.
    expect(lengthsFromEnds(60, 90)).toEqual([60, 90]);
    for (const [shortest, longest] of [[30, 15], [0, 30], [5, 365], [3.5, 30], [NaN, 30], [5, 1e9]]) expect(lengthsFromEnds(shortest, longest), `${shortest} to ${longest}`).toBeNull();
  });
  it("a new calendar starts with 15 minutes, 30 minutes and 1 hour", () => {
    expect(DEFAULT_LENGTHS).toEqual([15, 30, 60]);
    expect(readLengths(DEFAULT_LENGTHS.join(","))).toEqual(DEFAULT_LENGTHS);
  });
  it("the length shown first is the one closest to 30 minutes, the shorter when two are equally close", () => {
    expect(firstLength([5, 10, 15, 30, 45])).toBe(30);
    expect(firstLength([45, 60, 90])).toBe(45);
    expect(firstLength([5, 10, 15])).toBe(15);
    expect(firstLength([25, 35])).toBe(25);
    expect(firstLength([60, 15])).toBe(15);
    expect(firstLength([120])).toBe(120);
    expect(firstLength([])).toBeNull();
  });
  it("a length in words: minutes under an hour, hours from an hour on", () => {
    expect(lengthWords(5)).toBe("5 minutes");
    expect(lengthWords(45)).toBe("45 minutes");
    expect(lengthWords(60)).toBe("1 hour");
    expect(lengthWords(65)).toBe("1 hour 5 minutes");
    expect(lengthWords(90)).toBe("1 hour 30 minutes");
    expect(lengthWords(120)).toBe("2 hours");
    expect(lengthWords(360)).toBe("6 hours");
  });
});

describe("the time kept free after every call (plans/42)", () => {
  it("is 2 minutes, and a customer is taken until then", () => {
    expect(AFTER_CALL_MINUTES).toBe(2);
    expect(takenUntil(S)).toEqual(new Date(S.getTime() + 2 * 60_000));
  });
  it("is the shortest break a host can choose: 1 minute is no longer offered", () => {
    expect([...BREAK_CHOICES_MINUTES]).toEqual([2, 5, 10, 15, 30]);
    expect(Math.min(...BREAK_CHOICES_MINUTES)).toBe(AFTER_CALL_MINUTES);
  });
});

describe("a once-only key for the phone app", () => {
  const made = new Date("2026-11-20T12:34:56.789Z");
  it("is an id like any other, carries the moment it was made, and is never the same twice", () => {
    const key = newRequestKey(made);
    expect(isUuid(key)).toBe(true);
    expect(requestKeyMadeAt(key)).toEqual(made);
    expect(newRequestKey(made)).not.toBe(key);
  });
  it("makes a request for half a day and no longer", () => {
    const key = newRequestKey(made);
    expect(requestKeyLives(key, made)).toBe(true);
    expect(requestKeyLives(key, new Date(made.getTime() + REQUEST_KEY_LIFE_MS))).toBe(true);
    expect(requestKeyLives(key, new Date(made.getTime() + REQUEST_KEY_LIFE_MS + 1))).toBe(false);
  });
  it("a key from the future, a key of another kind, and something that is no key do not", () => {
    expect(requestKeyLives(newRequestKey(new Date(made.getTime() + 3_600_000)), made)).toBe(false);
    expect(requestKeyMadeAt("3f2c1b7a-9d4e-4f6a-8b1c-2d3e4f5a6b7c")).toBeNull();
    expect(requestKeyLives("3f2c1b7a-9d4e-4f6a-8b1c-2d3e4f5a6b7c", made)).toBe(false);
    expect(requestKeyLives("again", made)).toBe(false);
  });
});

describe("a time a host keeps for one person (plans/56)", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const after = (hours: number, minutes = 0) => new Date(now.getTime() + hours * 3_600_000 + minutes * 60_000);
  it("can be booked until 10 minutes before its start, a paid and a free call alike (plans/101, rule 6)", () => {
    expect(KEPT_LEAD_MINUTES).toBe(10);
    expect(keptStartBookable({ now, startsAt: after(0, 9) })).toBe(false);
    expect(keptStartBookable({ now, startsAt: after(0, 10) })).toBe(true);
    expect(keptStartBookable({ now, startsAt: after(32) })).toBe(true);
  });

  it("a start that has passed can never be booked", () => {
    expect(keptStartBookable({ now, startsAt: after(-1) })).toBe(false);
  });

  it("the last moment it can be booked is 10 minutes before the start, and agrees with the rule itself on both sides", () => {
    const start = after(100);
    const minute = 60_000;
    const until = keptBookableUntil({ startsAt: start });
    expect(until).toEqual(after(99, 50));
    expect(keptStartBookable({ startsAt: start, now: new Date(until.getTime() - minute) })).toBe(true);
    expect(keptStartBookable({ startsAt: start, now: until })).toBe(true);
    expect(keptStartBookable({ startsAt: start, now: new Date(until.getTime() + minute) })).toBe(false);
  });

  it("the limits: 10 open kept times for a host, 2 for one person, at most 90 days ahead", () => {
    expect(KEPT).toEqual({ perHost: 10, perPerson: 2, daysAhead: 90 });
  });

  it("two stretches touch when they share any time, and not when one ends as the other starts", () => {
    const taken = { start: after(10), end: after(11) };
    expect(touches(taken, after(10, 30), after(12))).toBe(true);
    expect(touches(taken, after(9), after(10, 1))).toBe(true);
    expect(touches(taken, after(11), after(12))).toBe(false);
    expect(touches(taken, after(9), after(10))).toBe(false);
  });
});

describe("a proposed time expires (plans/69, choice R)", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const after = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

  it("24 hours after she proposes it, when its start is far enough away", () => {
    expect(PROPOSAL_HOURS).toBe(24);
    expect(proposalExpiresAt({ now, startsAt: after(72) })).toEqual(after(24));
  });

  it("or at the last moment it can still be booked by the clock, 10 minutes before its start, when that comes first", () => {
    expect(proposalExpiresAt({ now, startsAt: after(10) })).toEqual(new Date(after(10).getTime() - 10 * 60_000));
    const soon = { now, startsAt: after(3) };
    expect(proposalExpiresAt(soon)).toEqual(keptBookableUntil(soon));
  });
});

describe("the part a moved call's once-only keys carry (plans/131, part 2)", () => {
  it("is empty for a call that never moved, so every key written before stays what it was", () => {
    expect(movedKeyPart(0)).toBe("");
  });
  it("differs for each move, so a reminder or a card email can be written again for the new time", () => {
    expect(movedKeyPart(1)).toBe(":m1");
    expect(movedKeyPart(2)).toBe(":m2");
  });
});

// plans/176-two-steps-to-start.md, part 2.
describe("who may be asked for a time, and who can make a call", () => {
  it("a host who charges can be asked before Stripe has approved her payout account, and makes no call until then", () => {
    expect(mayBeAsked({ paid: true, paymentsOn: true })).toBe(true);
    expect(canMakeCalls({ paid: true, paymentsOn: true, payoutsReady: false })).toBe(false);
    expect(canMakeCalls({ paid: true, paymentsOn: true, payoutsReady: true })).toBe(true);
  });
  it("with payments switched off nobody can ask a host who charges", () => {
    expect(mayBeAsked({ paid: true, paymentsOn: false })).toBe(false);
    expect(canMakeCalls({ paid: true, paymentsOn: false, payoutsReady: true })).toBe(false);
  });
  it("a host whose price is zero needs no payout account for either", () => {
    expect(mayBeAsked({ paid: false, paymentsOn: false })).toBe(true);
    expect(canMakeCalls({ paid: false, paymentsOn: false, payoutsReady: false })).toBe(true);
  });
  it("only an ordinary request reaches her before then: not a call right now, a time she keeps, or a call with member time", () => {
    expect(isOrdinaryRequest({ source: "customer" })).toBe(true);
    expect(isOrdinaryRequest({ source: "customer", keptTimeId: null, partMonthId: null })).toBe(true);
    expect(isOrdinaryRequest({ source: "now" })).toBe(false);
    expect(isOrdinaryRequest({ source: "customer", keptTimeId: "k1" })).toBe(false);
    expect(isOrdinaryRequest({ source: "customer", partMonthId: "m1" })).toBe(false);
  });
});
