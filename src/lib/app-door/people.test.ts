import { describe, expect, it, vi } from "vitest";

// Only the plain reading of what was sent is tried here: nothing reads a database.
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { markFor } from "./mark";
import { readChoices } from "./people";

describe("what the app may send as a choice of emails about a host", () => {
  it("the tick, the hours, or both: only what was sent is handed on", () => {
    expect(readChoices({ tellOnline: true })).toEqual({ given: { tellOnline: true } });
    expect(readChoices({ tellOnline: false, hours: { from: 540, to: 1020 } })).toEqual({ given: { tellOnline: false, hours: { from: 540, to: 1020 } } });
    // "Any time" clears the hours. Hours may run past midnight.
    expect(readChoices({ hours: null })).toEqual({ given: { hours: null } });
    expect(readChoices({ hours: { from: 1320, to: 120 } })).toEqual({ given: { hours: { from: 1320, to: 120 } } });
  });

  it("the choice about diary posts is never read: alone it leaves nothing to save, beside a real choice it is left out", () => {
    expect(readChoices({ tellPosts: false })).toEqual({ problem: null });
    expect(readChoices({ tellPosts: true, posts: "on" })).toEqual({ problem: null });
    expect(readChoices({ tellOnline: true, tellPosts: false })).toEqual({ given: { tellOnline: true } });
    expect(readChoices({ hours: null, tellPosts: true })).toEqual({ given: { hours: null } });
  });

  it("what cannot be used is refused: nothing, a tick that is not yes or no, hours that are not two different whole hours", () => {
    for (const nothing of [null, undefined, "x", 3, [], {}]) expect(readChoices(nothing)).toEqual({ problem: null });
    expect(readChoices({ tellOnline: "yes" })).toEqual({ problem: null });
    const hoursWrong = { problem: 'Choose both hours, and two different ones, or leave both on "any time". Nothing was changed.' };
    for (const hours of [{ from: 540, to: 540 }, { from: 545, to: 600 }, { from: 0, to: 1440 }, { from: -60, to: 60 }, { from: 540 }, { from: "540", to: 600 }, "9 to 5", 9]) expect(readChoices({ tellOnline: true, hours }), JSON.stringify(hours)).toEqual(hoursWrong);
  });
});

describe("a mark for a person", () => {
  it("is made of what it is for and of the people, and differs when any of them does", () => {
    const before = process.env.BETTER_AUTH_SECRET;
    process.env.BETTER_AUTH_SECRET = "a secret for this test only";
    try {
      const mark = markFor("contact", "maya", "ben");
      expect(mark).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(markFor("contact", "maya", "ben")).toBe(mark);
      for (const other of [markFor("followed", "maya", "ben"), markFor("contact", "ben", "maya"), markFor("contact", "olga", "ben"), markFor("invitation", "maya", "ben", "membership-1", "invite-1")]) expect(other).not.toBe(mark);
      // A later invitation to the same person has another mark than the earlier one.
      expect(markFor("invitation", "maya", "ben", "membership-1", "invite-2")).not.toBe(markFor("invitation", "maya", "ben", "membership-1", "invite-1"));
      // Without the server's secret no mark is made at all.
      delete process.env.BETTER_AUTH_SECRET;
      expect(() => markFor("contact", "maya", "ben")).toThrow("BETTER_AUTH_SECRET is not set");
    } finally {
      if (before === undefined) delete process.env.BETTER_AUTH_SECRET;
      else process.env.BETTER_AUTH_SECRET = before;
    }
  });
});
