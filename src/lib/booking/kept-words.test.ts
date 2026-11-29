import { describe, expect, it, vi } from "vitest";

// The sentences write money with a helper whose file also reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { bookPoints, type Part } from "./book-words";
import { KEPT_WORDS } from "./kept-words";
import { REQUEST_WORDS, stageWords } from "./request-words";

const text = (points: Part[][]) =>
  points.map((point) => point.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "[a moment]")).join("")).join("\n");
const input = { hostName: "Maria", freeCancelMinutes: 1440, answerBy: new Date("2026-12-02T12:00:00Z"), payBy: new Date("2026-12-03T12:00:00Z"), hostToo: false };

describe("the booking page's sentences for a time the host kept (plans/56, decision 7)", () => {
  it("an ordinary request is told what it always was: a request, an answer later, a free taking back", () => {
    const words = text(bookPoints({ ...input, totalCents: 4000 }));
    expect(words).toContain("This is a request, not a reservation.");
    expect(words).toContain("You will have an answer by");
    expect(words).toContain("You can take the request back for free");
    expect(words).toContain("If your request is accepted, $40.00 is held on your card");
  });

  it("a paid kept time promises no answer later, no other people and no taking back: it is booked when the card is saved", () => {
    const words = text(bookPoints({ ...input, totalCents: 4000, kept: true }));
    expect(words).toContain("This time is kept for you. Nobody else can ask Maria for it.");
    expect(words).toContain("Your call is booked as soon as your card is saved.");
    expect(words).toContain("there is no waiting for an answer");
    expect(words).toContain("Nothing is held or charged now. $40.00 is held on your card 2 days before the call");
    for (const untrue of ["not a reservation", "Other people may ask", "You will have an answer by", "take the request back", "If your request is accepted", "While you wait"]) expect(words).not.toContain(untrue);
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

  it("at the card step the customer is told the card books the call, not that it sends a request", () => {
    expect(stageWords({ ...booking, stage: "card", keptTimeId: "k" }, "customer")).toBe("Almost there: enter your card to book the call.");
    expect(stageWords({ ...booking, stage: "card" }, "customer")).toBe("Almost there: enter your card to send the request.");
    expect(REQUEST_WORDS.keptCard).toContain("The call is booked as soon as the card is saved.");
    expect(REQUEST_WORDS.keptCardButton).toBe("Save card and book the call");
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
    expect(KEPT_WORDS.tooSoon(2, false)).toBe("That is too soon for the time to be booked. A time you keep must start more than 2 hours from now.");
    expect(KEPT_WORDS.tooSoon(32, true)).toContain("booked and paid for");
  });
});
