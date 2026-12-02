import { describe, expect, it, vi } from "vitest";

// The sentences write money with a helper whose file also reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { bookPoints, pointsInView, type Part } from "./book-words";

const words = (point: Part[]) => point.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "[a moment]")).join("");
const fixed = { hostName: "Mia", freeCancelMinutes: 1440, answerBy: new Date("2026-12-02T12:00:00Z"), payBy: new Date("2026-12-03T12:00:00Z") };
const CANCEL = "You can cancel for free until 24 hours before the call starts. After that, cancelling costs the full booked price.";
const CANCEL_FREE = "You can cancel for free any time before the call starts.";

/** The eight cases: paid or free, an ordinary request or a kept time, each for someone who is a host too. With how each of the three points in view begins, and how many points there are. */
const cases = [
  { name: "a paid request", totalCents: 4000, kept: false, hostToo: false, all: 9, view: ["This is a request, not a reservation.", "Nothing is held or charged now.", CANCEL] },
  { name: "a paid request by a host", totalCents: 4000, kept: false, hostToo: true, all: 10, view: ["This is a request, not a reservation.", "Nothing is held or charged now.", CANCEL] },
  { name: "a free request", totalCents: 0, kept: false, hostToo: false, all: 5, view: ["This is a request, not a reservation.", "You will have an answer by ", CANCEL_FREE] },
  { name: "a free request by a host", totalCents: 0, kept: false, hostToo: true, all: 6, view: ["This is a request, not a reservation.", "You will have an answer by ", CANCEL_FREE] },
  { name: "a paid kept time", totalCents: 4000, kept: true, hostToo: false, all: 7, view: ["Your call is booked as soon as your card is saved.", "Nothing is held or charged now.", CANCEL] },
  { name: "a paid kept time for a host", totalCents: 4000, kept: true, hostToo: true, all: 8, view: ["Your call is booked as soon as your card is saved.", "Nothing is held or charged now.", CANCEL] },
  { name: "a free kept time", totalCents: 0, kept: true, hostToo: false, all: 3, view: ["This time is kept for you.", "Your call is booked as soon as you press the button.", CANCEL_FREE] },
  { name: "a free kept time for a host", totalCents: 0, kept: true, hostToo: true, all: 4, view: ["This time is kept for you.", "Your call is booked as soon as you press the button.", CANCEL_FREE] },
];

describe("which points of the booking page are in view (plans/75-easier-to-use.md, choice V)", () => {
  for (const one of cases) {
    const points = bookPoints({ ...fixed, totalCents: one.totalCents, kept: one.kept, hostToo: one.hostToo });
    const inView = pointsInView({ totalCents: one.totalCents, kept: one.kept, hostToo: one.hostToo });
    const view = points.filter((_, at) => inView.includes(at));
    const folded = points.filter((_, at) => !inView.includes(at));

    it(`${one.name}: three points are in view, and they are the right three`, () => {
      expect(points).toHaveLength(one.all);
      expect(view).toHaveLength(3);
      view.forEach((point, at) => expect(words(point).startsWith(one.view[at])).toBe(true));
    });
    it(`${one.name}: every point is there exactly once, in view or folded, and both keep the list's order`, () => {
      // Places in the list, each once, in rising order: so the points in view stand in the order the full list has.
      expect(inView.every((at, index) => Number.isInteger(at) && at >= 0 && at < points.length && (index === 0 || at > inView[index - 1]))).toBe(true);
      expect(view.length + folded.length).toBe(points.length);
      expect([...view, ...folded].map(words).sort()).toEqual(points.map(words).sort());
      // The folded ones are today's list with the three taken out, nothing moved.
      expect(folded.map(words)).toEqual(points.map(words).filter((point) => !view.map(words).includes(point)));
    });
    it(`${one.name}: "Full details" is ${one.all === 3 ? "missing, since nothing is folded" : "there"}`, () => {
      expect(folded.length > 0).toBe(one.all > 3);
    });
  }

  it("the point for someone who is a host too is always folded", () => {
    for (const one of cases.filter((each) => each.hostToo)) {
      const points = bookPoints({ ...fixed, totalCents: one.totalCents, kept: one.kept, hostToo: true });
      const inView = pointsInView({ totalCents: one.totalCents, kept: one.kept, hostToo: true });
      const at = points.findIndex((point) => words(point).startsWith("You are a host too:"));
      expect(at).toBeGreaterThan(-1);
      expect(inView).not.toContain(at);
    }
  });

  it("only a free kept time of someone who is not a host has nothing to fold", () => {
    const nothingFolded = cases.filter((one) => one.all === 3).map((one) => one.name);
    expect(nothingFolded).toEqual(["a free kept time"]);
  });

  it("the cancelling rule moves up for a paid call: the points about the charge after the call stand under it, folded", () => {
    const points = bookPoints({ ...fixed, totalCents: 4000, hostToo: false });
    const inView = pointsInView({ totalCents: 4000, hostToo: false });
    const folded = points.filter((_, at) => !inView.includes(at)).map(words);
    expect(folded.some((point) => point.startsWith("After the call you are charged"))).toBe(true);
    expect(folded.some((point) => point.startsWith("If your card cannot be held"))).toBe(true);
    expect(folded.some((point) => point.includes("End call now"))).toBe(true);
  });
});
