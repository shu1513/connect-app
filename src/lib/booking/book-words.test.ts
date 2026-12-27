import { describe, expect, it, vi } from "vitest";

// The sentences write money with a helper whose file also reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { APP_NAME } from "@/lib/home/app-name";
import { BOOK_WORDS, bookPoints, CARD_WORDS, cardTermsMore, cardTermsWords, pointsInView, type Part, whatIsAskedFor } from "./book-words";

const words = (point: Part[]) => point.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "[a moment]")).join("");
// Asked on 1 December at noon for a call on 5 December at noon: she answers by 2 December, the card is tried on 3 December.
const fixed = { hostName: "Mia", freeCancelMinutes: 1440, answerBy: new Date("2026-12-02T12:00:00Z"), payBy: { kind: "day_before" as const, until: new Date("2026-12-04T12:00:00Z") } };
const CANCEL = "You can cancel for free until 24 hours before the call starts. After that, cancelling costs the full booked price.";
const CANCEL_FREE = "You can cancel for free any time before the call starts.";

/** The eight cases: paid or free, an ordinary request or a kept time, each for someone who is a host too. With how each point in view begins, and how many points there are. Her cancelling rule here is 24 hours, which costs something: so it is in view for a paid call. */
const HELD = "Nothing is charged now. If Mia accepts the call, $40.00 is held on your card 48 hours before the call starts. You will be charged after the call.";
const HELD_KEPT = "Nothing is charged now. $40.00 is held on your card 48 hours before the call starts. You will be charged after the call.";
const cases = [
  { name: "a paid request", totalCents: 4000, kept: false, hostToo: false, all: 9, view: [HELD, CANCEL] },
  { name: "a paid request by a host", totalCents: 4000, kept: false, hostToo: true, all: 10, view: [HELD, CANCEL] },
  { name: "a free request", totalCents: 0, kept: false, hostToo: false, all: 5, view: [CANCEL_FREE] },
  { name: "a free request by a host", totalCents: 0, kept: false, hostToo: true, all: 6, view: [CANCEL_FREE] },
  { name: "a paid kept time", totalCents: 4000, kept: true, hostToo: false, all: 7, view: ["Your call is booked as soon as your card is saved.", HELD_KEPT, CANCEL] },
  { name: "a paid kept time for a host", totalCents: 4000, kept: true, hostToo: true, all: 8, view: ["Your call is booked as soon as your card is saved.", HELD_KEPT, CANCEL] },
  { name: "a free kept time", totalCents: 0, kept: true, hostToo: false, all: 3, view: ["Your call is booked as soon as you press the button.", CANCEL_FREE] },
  { name: "a free kept time for a host", totalCents: 0, kept: true, hostToo: true, all: 4, view: ["Your call is booked as soon as you press the button.", CANCEL_FREE] },
];

describe("which points of the booking page are in view (plans/75-easier-to-use.md, choice V; one line since plans/120)", () => {
  for (const one of cases) {
    const points = bookPoints({ ...fixed, totalCents: one.totalCents, kept: one.kept, hostToo: one.hostToo });
    const inView = pointsInView({ freeCancelMinutes: 1440, totalCents: one.totalCents, kept: one.kept, hostToo: one.hostToo });
    const view = points.filter((_, at) => inView.includes(at));
    const folded = points.filter((_, at) => !inView.includes(at));

    it(`${one.name}: ${one.view.length} in view, and they are the right ones`, () => {
      expect(points).toHaveLength(one.all);
      expect(view).toHaveLength(one.view.length);
      view.forEach((point, at) => expect(words(point).startsWith(one.view[at])).toBe(true));
    });
    it(`${one.name}: every point is there exactly once, in view or folded, and both keep the list's order`, () => {
      // Places in the list, each once, in rising order: so the points in view stand in the order the full list has.
      expect(inView.every((at, index) => Number.isInteger(at) && at >= 0 && at < points.length && (index === 0 || at > inView[index - 1]))).toBe(true);
      expect(view.length + folded.length).toBe(points.length);
      expect([...view, ...folded].map(words).sort()).toEqual(points.map(words).sort());
      // The folded ones are the list with those in view taken out, nothing moved.
      expect(folded.map(words)).toEqual(points.map(words).filter((point) => !view.map(words).includes(point)));
    });
    it(`${one.name}: "Full details" is there`, () => {
      expect(folded.length).toBeGreaterThan(0);
    });
  }

  it("the point for someone who is a host too is always folded", () => {
    for (const one of cases.filter((each) => each.hostToo)) {
      const points = bookPoints({ ...fixed, totalCents: one.totalCents, kept: one.kept, hostToo: true });
      const inView = pointsInView({ freeCancelMinutes: 1440, totalCents: one.totalCents, kept: one.kept, hostToo: true });
      const at = points.findIndex((point) => words(point).startsWith("You are a host too:"));
      expect(at).toBeGreaterThan(-1);
      expect(inView).not.toContain(at);
    }
  });

  it("someone who has asked before has the money line under \"Full details\"; her cancelling rule stays in view (the founder, 21 December 2026)", () => {
    const points = bookPoints({ ...fixed, totalCents: 4000, hostToo: false });
    const first = pointsInView({ freeCancelMinutes: 1440, totalCents: 4000, hostToo: false });
    const later = pointsInView({ freeCancelMinutes: 1440, totalCents: 4000, hostToo: false, askedBefore: true });
    expect(first.map((at) => words(points[at]))[0]).toMatch(/^Nothing is charged now\./);
    expect(later.map((at) => words(points[at]))).toEqual([CANCEL]);
    // With no cancelling rule to show, nothing is in view.
    expect(pointsInView({ freeCancelMinutes: 0, totalCents: 4000, hostToo: false, askedBefore: true })).toEqual([]);
    // A time she keeps is still said to be booked at once; a free call has no money line to put away.
    expect(pointsInView({ freeCancelMinutes: 1440, totalCents: 4000, hostToo: false, kept: true, askedBefore: true })).toHaveLength(2);
    expect(pointsInView({ freeCancelMinutes: 1440, totalCents: 0, hostToo: false, askedBefore: true })).toEqual(pointsInView({ freeCancelMinutes: 1440, totalCents: 0, hostToo: false }));
  });

  it("an ordinary request says under \"Full details\" that the host has to accept, and nowhere \"not a reservation\" (the button that leads to it says \"Reserve\")", () => {
    const points = bookPoints({ ...fixed, totalCents: 4000, hostToo: false });
    const inView = pointsInView({ freeCancelMinutes: 1440, totalCents: 4000, hostToo: false });
    expect(words(points[0])).toBe("Mia has to accept before the call is booked.");
    expect(points.map(words).join(" ")).not.toContain("Other people may ask");
    expect(inView).not.toContain(0);
    expect(points.map(words).join(" ")).not.toContain("not a reservation");
  });

  it("a cancelling rule that costs something is in view, right after the money line (the founder, 14 December 2026); free until the call starts stays folded", () => {
    for (const minutes of [60, 720, 1440]) {
      const points = bookPoints({ ...fixed, freeCancelMinutes: minutes, totalCents: 4000, hostToo: false });
      const inView = pointsInView({ freeCancelMinutes: minutes, totalCents: 4000, hostToo: false });
      expect(inView).toHaveLength(2);
      expect(words(points[inView[1]])).toMatch(/^You can cancel for free until (1 hour|12 hours|24 hours) before the call starts\. After that, cancelling costs the full booked price\.$/);
    }
    // A time she keeps: booked at once, the money line, her rule.
    const kept = bookPoints({ ...fixed, totalCents: 4000, hostToo: true, kept: true });
    expect(pointsInView({ freeCancelMinutes: 1440, totalCents: 4000, hostToo: true, kept: true }).map((at) => words(kept[at])).slice(1)).toEqual([HELD_KEPT, CANCEL]);
    // A free call is always cancelled for free, whatever her rule for paid ones.
    expect(pointsInView({ freeCancelMinutes: 1440, totalCents: 0, hostToo: false })).toHaveLength(1);
  });

  it("the one line of a paid call whose cancelling is free is the founder's (14 December 2026): nothing charged now, held 48 hours before, charged after; the rest is folded", () => {
    const points = bookPoints({ ...fixed, freeCancelMinutes: 0, totalCents: 4000, hostToo: false });
    const inView = pointsInView({ freeCancelMinutes: 0, totalCents: 4000, hostToo: false });
    expect(inView.map((at) => words(points[at]))).toEqual([HELD]);
    const folded = points.filter((_, at) => !inView.includes(at)).map(words);
    expect(folded).toContain(CANCEL_FREE);
    expect(folded.some((point) => point.startsWith("You do not need to come back for the hold. If your card cannot be held"))).toBe(true);
    expect(folded.some((point) => point.startsWith("After the call you are charged"))).toBe(true);
    expect(folded.some((point) => point.includes("End call now"))).toBe(true);
  });

  it("a call less than 72 and a half hours away says that the money may be held right away, since her yes can come inside the 48 hours", () => {
    // 72 hours and 5 minutes ahead is "day_before" too, but her 24 hours begin when the card is saved, up to 30 minutes later.
    const edge = { kind: "day_before" as const, until: new Date(fixed.answerBy.getTime() + 24 * 3_600_000 + 5 * 60_000) };
    const justFar = { kind: "day_before" as const, until: new Date(fixed.answerBy.getTime() + 24 * 3_600_000 + 30 * 60_000) };
    expect(words(bookPoints({ ...fixed, payBy: justFar, totalCents: 4000, hostToo: false })[4])).toBe(HELD);
    // A time she keeps is booked when the card is saved: nothing waits for an answer.
    expect(words(bookPoints({ ...fixed, payBy: edge, totalCents: 4000, hostToo: false, kept: true })[2])).toBe(HELD_KEPT);
    for (const payBy of [{ kind: "a_day" as const }, { kind: "close" as const }, edge]) {
      const points = bookPoints({ ...fixed, payBy, totalCents: 4000, hostToo: false });
      const [at] = pointsInView({ freeCancelMinutes: 1440, totalCents: 4000, hostToo: false });
      expect(words(points[at])).toBe("Nothing is charged now. If Mia accepts the call, $40.00 is held on your card 48 hours before the call starts, or immediately if the call is sooner. You will be charged after the call.");
    }
  });
});

describe("booking on short notice (plans/101-booking-on-short-notice.md)", () => {
  it("the app's first line says the cancelling rule only when cancelling is free until the call starts: a rule that costs something is in view among the points, and not said twice", () => {
    expect(whatIsAskedFor(true, 0)).toBe("A live, private one-on-one video call. It is not recorded. You can cancel for free any time before the call starts.");
    expect(whatIsAskedFor(true, 1440)).toBe("A live, private one-on-one video call. It is not recorded.");
    expect(whatIsAskedFor(true, 1440, true)).toBe("A live, private one-on-one video call. It is not recorded.");
    // A free call can always be cancelled for free, however close it is.
    expect(whatIsAskedFor(false, 1440, true)).toBe(whatIsAskedFor(false, 1440));
  });

  const all = (input: Parameters<typeof bookPoints>[0]) => bookPoints(input).map(words);

  it("a time whose free cancelling has passed says until when cancelling is free, in a point of its own, in view", () => {
    const input = { ...fixed, totalCents: 4000, hostToo: false, cancelPassed: true };
    const points = bookPoints(input);
    const inView = pointsInView({ freeCancelMinutes: 1440, cancelPassed: true, totalCents: 4000, hostToo: false });
    const at = points.findIndex((point) => words(point).includes("This call starts sooner than Mia's time for free cancelling."));
    expect(words(points[at])).toBe("This call starts sooner than Mia's time for free cancelling. So cancelling is free only until the price is held on your card, which happens right after Mia accepts. After that it costs the full booked price.");
    expect(inView).toContain(at);
    expect(all(input).join("\n")).not.toContain(CANCEL);
    // For a time she keeps for him the money is held right after he books.
    expect(all({ ...input, kept: true }).join("\n")).toContain("which happens right after you book. After that it costs the full booked price.");
  });

  it("the card point: the moment itself far ahead, 24 hours closer in, 15 minutes when the call is very close", () => {
    const point = (payBy: Parameters<typeof bookPoints>[0]["payBy"]) => all({ ...fixed, totalCents: 4000, hostToo: false, payBy }).find((each) => each.startsWith("You do not need to come back for the hold. If your card cannot be held"));
    expect(point(fixed.payBy)).toBe("You do not need to come back for the hold. If your card cannot be held, we email you and you can fix it until [a moment]. After that an unpaid call is cancelled at no cost.");
    expect(point({ kind: "a_day" })).toBe("You do not need to come back for the hold. If your card cannot be held, we email you at once and you have 24 hours to fix it on the call's page, but no later than 1 hour before the call. If Mia says yes close to the call, you have at least 15 minutes, but never past its start. The call's page shows until when. After that an unpaid call is cancelled at no cost.");
    expect(point({ kind: "close" })).toBe("You do not need to come back for the hold. If your card cannot be held, we email you at once and you have 15 minutes to fix it on the call's page, and never past the start of the call. After that an unpaid call is cancelled at no cost.");
  });

  it("a customer is told why a close time cannot be asked for, and how close a time can be", () => {
    expect(BOOK_WORDS.tooSoon("Hana", 10)).toBe("This time starts too soon. Hana takes requests until 10 minutes before a time. Please choose a later one.");
    expect(`${BOOK_WORDS.tooSoonTitle}. ${BOOK_WORDS.tooSoonWhy("Hana", 1440)}`).toBe(BOOK_WORDS.tooSoon("Hana", 1440));
    expect(BOOK_WORDS.tooSoon("Hana", 1440)).toContain("until 1 day before a time");
    expect(BOOK_WORDS.tooSoonKept).toBe("This time starts too soon. A time kept for you can be booked until 10 minutes before it starts.");
    expect(BOOK_WORDS.askUntil("Hana", 10)).toBe("You can ask Hana for a time until 10 minutes before it starts.");
    expect(BOOK_WORDS.askUntil("Hana", 2880)).toBe("You can ask Hana for a time until 2 days before it starts.");
  });

  it("the price line: the price of the booked length and nothing else (the founder, 13 December 2026)", () => {
    expect(BOOK_WORDS.price(5000, 30)).toBe("$50.00 for 30 minutes");
    expect(BOOK_WORDS.price(10000, 60)).toBe("$100.00 for 1 hour");
    expect(BOOK_WORDS.price(0, 30)).toBe("Free");
  });
});

describe("the tick box about the card (plans/120-reserve-and-a-shorter-booking-step.md)", () => {
  it("the tick box of a phone app installed before plan 121: the card is saved for future calls, and the price is named", () => {
    expect(cardTermsWords(5000)).toBe(
      `I allow ${APP_NAME} to save this card for my future calls and, if my request is accepted, to charge up to $50.00 after the call. Where I have a 14-day right to cancel (United Kingdom and Europe), I ask for the call as booked and know that the right ends once the call has taken place.`,
    );
    // A time the host keeps is booked when the card is saved: nothing of a request being accepted.
    expect(cardTermsWords(5000, true)).toContain("to save this card for my future calls and to charge up to $50.00 after the call.");
    expect(cardTermsMore(5000)).toBe(
      'If your request is accepted, up to $50.00 is held on your card while you are not present. If you ask for more time during the call, the price of that extra time is held on the same card and charged in the same way. You can remove the card at any time under "My cards" in your account.',
    );
  });
  it("no tick box on the website (plans/121-saved-cards.md): \"Card terms\" names the button, the card and the price", () => {
    expect(BOOK_WORDS.cardTermsTitle).toBe("Card terms");
    const typed = cardTermsMore(5000, false, { button: "Request to book", card: "new" });
    expect(typed.startsWith(`By pressing "Request to book" you allow ${APP_NAME} to save this card for your future calls and, if your request is accepted, to charge up to $50.00 after the call.`)).toBe(true);
    expect(typed).toContain('You can remove the card at any time under "My cards" in your account.');
    expect(typed).toContain("14-day right to cancel");
    const saved = cardTermsMore(5000, false, { button: "Request to book", card: { label: "Visa ending 4242" } });
    expect(saved.startsWith(`By pressing "Request to book" you allow ${APP_NAME}, if your request is accepted, to charge your Visa ending 4242 up to $50.00 after the call.`)).toBe(true);
    // A kept time is booked at the press: no "if your request is accepted" anywhere.
    const kept = cardTermsMore(5000, true, { button: "Book this call", card: { label: "Visa ending 4242" } });
    expect(kept.startsWith(`By pressing "Book this call" you allow ${APP_NAME} to charge your Visa ending 4242 up to $50.00 after the call. Up to $50.00 is held`)).toBe(true);
    expect(kept).not.toContain("accepted");
    // Nothing the founder ruled out: never "at most", and no card said to be removed after the call.
    for (const words of [typed, saved, kept]) {
      expect(words).not.toContain("at most");
      expect(words).not.toContain("removed once the call is over");
    }
    expect(CARD_WORDS.savedLine).toBe("Your card is saved for your next calls.");
  });
  it("the heading and the buttons: \"Call with Mia\", \"Request to book\"", () => {
    expect(BOOK_WORDS.title("Mia")).toBe("Call with Mia");
    expect(BOOK_WORDS.button(false)).toBe("Request to book");
    expect(BOOK_WORDS.button(true)).toBe("Continue to card details");
    expect(BOOK_WORDS.send).toBe("Request to book");
    expect(BOOK_WORDS.keptSend).toBe("Book this call");
  });
  it("a call with a host whose price is in Australian dollars is said in them everywhere (plans/182, part 5)", () => {
    const points = bookPoints({ ...fixed, totalCents: 10_000, hostToo: false, currency: "aud" }).map(words).join(" ");
    expect(points).toContain("A$100.00");
    expect(points).not.toMatch(/(^|[^A])\$100\.00/);
    expect(cardTermsMore(10_000, false, { button: "Request to book", card: "new" }, undefined, "aud")).toContain("A$100.00");
    expect(cardTermsWords(10_000, false, undefined, "aud")).toContain("A$100.00");
    // US dollars, named or not, read as they always did.
    expect(cardTermsWords(10_000, false, undefined, "usd")).toBe(cardTermsWords(10_000));
    expect(bookPoints({ ...fixed, totalCents: 10_000, hostToo: false, currency: "usd" })).toEqual(bookPoints({ ...fixed, totalCents: 10_000, hostToo: false }));
  });
});
