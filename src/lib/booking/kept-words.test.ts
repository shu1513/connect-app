import { describe, expect, it, vi } from "vitest";

// The sentences write money with a helper whose file also reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { BOOK_WORDS, bookPoints, pointsInView, type Part } from "./book-words";
import { KEPT_WORDS } from "./kept-words";
import { endedWords, REQUEST_WORDS, stageWords } from "./request-words";
import { requestWords } from "@/lib/home/words";

const text = (points: Part[][]) =>
  points.map((point) => point.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "[a moment]")).join("")).join("\n");
const input = { hostName: "Maria", freeCancelMinutes: 1440, answerBy: new Date("2026-12-02T12:00:00Z"), payBy: { kind: "day_before" as const, until: new Date("2026-12-03T12:00:00Z") }, hostToo: false };

describe("the people a host can keep a time for", () => {
  it("the day of the last call stands beside each name, so two people with one name read differently (plans/75, choice U)", () => {
    expect(KEPT_WORDS.personLine("Sam Lee", "Nov 20, 2026")).toBe("Sam Lee (last call Nov 20, 2026)");
    expect(KEPT_WORDS.personLine("Sam Lee", "Nov 20, 2026")).not.toBe(KEPT_WORDS.personLine("Sam Lee", "Nov 27, 2026"));
  });
});

describe("the booking page's sentences for a time the host kept (plans/56, decision 7)", () => {
  it("an ordinary request is told what it always was: a request, an answer later, a free taking back", () => {
    const words = text(bookPoints({ ...input, totalCents: 4000 }));
    expect(words).toContain("Maria has to accept before the call is booked.");
    expect(words).toContain("You will have an answer by");
    expect(words).toContain("You can cancel the request for free");
    expect(words).toContain("If Maria accepts the call, $40.00 is held on your card");
  });

  it("a time chosen out of the times a host proposed is not called kept: someone else may still take it until it is booked (plans/131)", () => {
    const words = text(bookPoints({ ...input, totalCents: 4000, kept: true, proposed: true }));
    expect(words).not.toContain("kept for you.");
    expect(words).not.toContain("Nobody else can ask");
    expect(words).not.toContain("by keeping this time");
    expect(words).toContain("This time is not kept for you yet. Until your call is booked, someone else may take it.");
    expect(words).toContain("Your call is booked as soon as your card is saved. Maria has already said yes to this time, so there is no waiting for an answer.");
    // The points stand where a kept time's stand.
    expect(bookPoints({ ...input, totalCents: 4000, kept: true, proposed: true })).toHaveLength(bookPoints({ ...input, totalCents: 4000, kept: true }).length);
  });

  it("of a time out of a proposal only the money and the cancelling rule are in view; the rest is under \"Full details\" (the founder, 15 December 2026)", () => {
    const points = bookPoints({ ...input, totalCents: 4000, kept: true, proposed: true });
    const inView = pointsInView({ totalCents: 4000, hostToo: false, kept: true, proposed: true, freeCancelMinutes: 1440 }).map((at) => text([points[at]]));
    expect(inView).toHaveLength(2);
    expect(inView[0]).toContain("Nothing is charged now. $40.00 is held on your card");
    expect(inView.join("\n")).not.toContain("Your call is booked as soon as");
    // A time she keeps for one person still says it in view.
    expect(text([bookPoints({ ...input, totalCents: 4000, kept: true })[pointsInView({ totalCents: 4000, hostToo: false, kept: true, freeCancelMinutes: 1440 })[0]]])).toContain("Your call is booked as soon as your card is saved.");
    // A free call out of a proposal: its one line is the cancelling rule.
    expect(pointsInView({ totalCents: 0, hostToo: false, kept: true, proposed: true, freeCancelMinutes: 1440 })).toEqual([2]);
  });

  it("a paid kept time promises no answer later, no other people and no taking back: it is booked when the card is saved", () => {
    const words = text(bookPoints({ ...input, totalCents: 4000, kept: true }));
    expect(words).toContain("This time is kept for you. Nobody else can ask Maria for it.");
    expect(words).toContain("Your call is booked as soon as your card is saved.");
    expect(words).toContain("there is no waiting for an answer");
    expect(words).toContain("Nothing is charged now. $40.00 is held on your card 48 hours before the call starts");
    expect(words).not.toContain("accepts the call");
    for (const untrue of ["not a reservation", "Other people may ask", "You will have an answer by", "cancel the request", "accepts the call", "While you wait"]) expect(words).not.toContain(untrue);
    // Everything about the money stays as for any paid call.
    expect(words).toContain("End call now");
    expect(words).toContain("You can cancel for free until 24 hours before the call starts.");
    expect(words).toContain("If your card cannot be held");
  });

  it("a free kept time is booked when the button is pressed, and can be cancelled for free like any free call", () => {
    const words = text(bookPoints({ ...input, totalCents: 0, kept: true }));
    expect(words).toContain("Your call is booked as soon as you press the button.");
    expect(words).toContain("You can cancel for free any time before the call starts.");
    expect(words).not.toContain("held on your card");
  });

  it("a person who is a host too is told what the call does to their own calendar, without a word about waiting", () => {
    const words = text(bookPoints({ ...input, totalCents: 0, kept: true, hostToo: true }));
    expect(words).toContain("You are a host too: nobody can book you during this call");
    expect(words).not.toContain("while this request waits");
  });
});

describe("the request page's sentences for a time the host kept", () => {
  const booking = { source: "customer", endedReason: null, totalCents: 4000, lengthMinutes: 30 };

  it("the card step has no sentence above it; the button says that the card books the call", () => {
    expect(stageWords({ ...booking, stage: "card", keptTimeId: "k" }, "customer")).toBe("");
    expect(stageWords({ ...booking, stage: "card" }, "customer")).toBe("");
    expect(REQUEST_WORDS.keptCardButton).toBe("Save card and book the call");
  });

  it("once the kept time is over, the card step no longer asks for a card or promises a booking", () => {
    const words = stageWords({ ...booking, stage: "card", keptTimeId: "k", keptOver: true }, "customer");
    expect(words).toBe("The host is no longer keeping this time, so this request cannot be completed. Nothing was held or charged.");
    expect(words).not.toContain("enter your card");
    // An ordinary request is never touched by that mark.
    expect(stageWords({ ...booking, stage: "card", keptOver: true }, "customer")).toBe("");
  });

  it("the host is not told she accepted something: the person booked the time she kept", () => {
    expect(stageWords({ ...booking, stage: "accepted", keptTimeId: "k" }, "host")).toBe("They booked the time you kept for them. The call is booked.");
    expect(stageWords({ ...booking, stage: "accepted" }, "host")).toBe("You accepted. The call is booked.");
    expect(stageWords({ ...booking, stage: "accepted", keptTimeId: "k" }, "customer")).toBe("Accepted. Your call is booked.");
  });
});

describe("the messages about a kept time", () => {
  it("say who kept it, when, for how long, and that booking it needs no answer", () => {
    const words = KEPT_WORDS.keptText("Maria", "Thursday, December 3 at 8:00 PM EST", 45);
    expect(KEPT_WORDS.keptSubject("Maria")).toBe("Maria has kept a time for you");
    expect(words).toContain("Thursday, December 3 at 8:00 PM EST, for 45 minutes");
    expect(words).toContain("without waiting for an answer");
    expect(KEPT_WORDS.removedText("Maria", "Thursday, December 3 at 8:00 PM EST", 60)).toBe("Maria is no longer keeping Thursday, December 3 at 8:00 PM EST (1 hour) for you. Nothing was booked.");
  });

  it("tell a host how far ahead a kept time must start", () => {
    // The same 10 minutes for a paid and a free call (plans/101-booking-on-short-notice.md, rule 6).
    expect(KEPT_WORDS.tooSoon(10)).toBe("That is too soon for the time to be booked. A time you keep must start at least 10 minutes from now.");
    expect(KEPT_WORDS.soonest(10)).toBe("A time you keep must start at least 10 minutes from now.");
  });

  it("the sentence for a host with nobody to choose is true whether she has had no customer yet or none can be booked with right now", () => {
    expect(KEPT_WORDS.noPeople).toContain("There is nobody you can keep a time for right now.");
    expect(KEPT_WORDS.noPeople).not.toContain("Nobody has been your customer");
  });

  it("a person who is taken at the kept time themselves is told so, and what frees it", () => {
    expect(BOOK_WORDS.keptOwnTaken).toBe("You already have a request or a call at that time, or within 2 minutes of it. You can book this time once that one is cancelled.");
  });
});

describe("a request that ended because the host proposed another time (plans/69, choice P)", () => {
  const ended = { stage: "passed_over", source: "customer", endedReason: "the host proposed another time", totalCents: 2000, lengthMinutes: 30 };

  it("says so to both people, and never that another request was accepted", () => {
    expect(stageWords(ended, "customer")).toBe("The host proposed another time.");
    expect(stageWords(ended, "host")).toBe("You proposed another time.");
  });
});

describe("a request whose time the host can no longer do (plans/135-a-clashing-request-stays.md)", () => {
  const asked = { source: "customer", totalCents: 2000, lengthMinutes: 30 };
  const taken = "the host is no longer available at that time";
  const said = "The host is no longer available at that time.";

  it("the customer never reads that another request was accepted, however it ended", () => {
    // One that ended by itself in the past, before this plan.
    expect(stageWords({ ...asked, stage: "passed_over", endedReason: "the host accepted another request" }, "customer")).toBe(said);
    expect(stageWords({ ...asked, stage: "passed_over", endedReason: "the host is no longer free at that time" }, "customer")).toBe(said);
    // She declined it, or left it unanswered, while a call of hers had the time.
    expect(stageWords({ ...asked, stage: "declined", endedReason: taken }, "customer")).toBe(said);
    expect(stageWords({ ...asked, stage: "ran_out", endedReason: taken }, "customer")).toBe(said);
    expect(endedWords({ ...asked, stage: "ran_out", endedReason: taken }, "customer")).toBeNull();
    // A request for a call right now has no "that time".
    expect(stageWords({ ...asked, source: "now", stage: "passed_over", endedReason: "the host accepted another request" }, "customer")).toBe("The host is no longer available.");
    for (const stage of ["declined", "passed_over", "ran_out"]) for (const endedReason of [taken, "the host accepted another request", "declined by the host", "not answered in time"]) expect(stageWords({ ...asked, stage, endedReason }, "customer")).not.toMatch(/another request/);
  });

  it("the host reads what she did", () => {
    expect(stageWords({ ...asked, stage: "declined", endedReason: taken }, "host")).toBe("You declined this request.");
    expect(stageWords({ ...asked, stage: "ran_out", endedReason: taken }, "host")).toBe("This request ended because it was not answered in time.");
  });

  it("the home page's line says the same", () => {
    expect(requestWords({ source: "customer", stage: "passed_over", endedReason: "the host accepted another request" })).toBe(taken);
    expect(requestWords({ source: "customer", stage: "declined", endedReason: taken })).toBe(taken);
    expect(requestWords({ source: "customer", stage: "ran_out", endedReason: taken })).toBe(taken);
    expect(requestWords({ source: "customer", stage: "declined", endedReason: "declined by the host" })).toBe("the host could not take it");
  });

  it("the one message names the old time, the new time, its length and until when it is kept", () => {
    const text = KEPT_WORDS.proposedText("Maria", "Friday 6:30 PM", "Saturday 5:00 PM", 30, "Friday 5:00 PM");
    expect(text).toContain("Maria cannot do Friday 6:30 PM, and has kept another time for you instead: Saturday 5:00 PM, for 30 minutes. It is kept for you until Friday 5:00 PM.");
    expect(text).toContain("the call is fixed at once");
    // A card typed for one call was removed with its request; a card kept in the account (plans/121) is not, and nothing is said of it.
    expect(text).toContain("Nothing was held or charged for it, and any card details saved for it are removed.");
    const stays = KEPT_WORDS.proposedText("Maria", "Friday 6:30 PM", "Saturday 5:00 PM", 30, "Friday 5:00 PM", true);
    expect(stays).toContain("Nothing was held or charged for it. When you book the new time");
    expect(stays).not.toContain("removed");
  });
});
