import { describe, expect, it } from "vitest";
import { backTo } from "./back-to";

describe("where Accept and Decline go back to", () => {
  it("is the list the button was on", () => {
    expect(backTo("requests", "b1")).toBe("/host/requests");
    expect(backTo("home", "b1")).toBe("/");
  });
  it("is the home page with the same days, for the box of the calendar", () => {
    expect(backTo("calendar:2026-12-07", "b1", 35)).toBe("/?in=calendar&day=2026-12-07&n=z");
    // No day in view was named (today's days), or what follows is not a day: the home page as it opens.
    expect(backTo("calendar:", "b1", 35)).toBe("/?in=calendar&n=z");
    expect(backTo("calendar:https://elsewhere.example", "b1", 35)).toBe("/?in=calendar&n=z");
    expect(backTo("calendar:2026-02-31", "b1", 35)).toBe("/?in=calendar&n=z");
  });
  it("is the page of the request for anything else", () => {
    expect(backTo(null, "b1")).toBe("/bookings/b1");
    expect(backTo("", "b1")).toBe("/bookings/b1");
    expect(backTo("https://elsewhere.example", "b1")).toBe("/bookings/b1");
    expect(backTo("/account", "b1")).toBe("/bookings/b1");
    // A name every object has is not a page of ours.
    expect(backTo("constructor", "b1")).toBe("/bookings/b1");
    expect(backTo("toString", "b1")).toBe("/bookings/b1");
  });
});
