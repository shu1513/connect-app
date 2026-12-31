import { describe, expect, it } from "vitest";
import type { OfferChangePage } from "./host-page";
import { touchesNobody } from "./touches-nobody";

const first: Extract<OfferChangePage, { kind: "ok" }> = {
  kind: "ok",
  what: "first_offer",
  nothingChanges: false,
  save: { on: true, priceCents: 1500, minutes: 60, mark: "a-made-up-mark" },
  currency: "usd",
  pricePer15Cents: 1500,
  minutes: 60,
  monthlyCents: 6000,
  regularMonthCents: 8000,
  newInvitations: false,
  invitationsTakenBack: 0,
  renewalsStopping: 0,
  pausedAtOnce: 0,
  lowered: 0,
  loweredFromPer15Cents: null,
  lessPerMonthCents: 0,
  lessForHostCents: 0,
  paying: 0,
};

describe("a change to a host's membership that is saved by one press (plans/193)", () => {
  it("a first offer, and a change that leaves every member as they are, touch nobody", () => {
    expect(touchesNobody(first)).toBe(true);
    // Members who pay, and whose price and time stay: new invitations get the new terms, nobody else is touched.
    expect(touchesNobody({ ...first, what: "change", newInvitations: true, paying: 3 })).toBe(true);
  });

  it("an invitation taken back, a member stopped or paused, or a price that goes down for good is shown first", () => {
    for (const touched of [{ invitationsTakenBack: 1 }, { renewalsStopping: 1 }, { pausedAtOnce: 1 }, { lowered: 1, loweredFromPer15Cents: 2000 }]) expect(touchesNobody({ ...first, what: "change", ...touched })).toBe(false);
  });

  it("switching off always asks, and a change that changes nothing saves nothing", () => {
    expect(touchesNobody({ ...first, what: "switch_off", save: { ...first.save, on: false } })).toBe(false);
    expect(touchesNobody({ ...first, nothingChanges: true })).toBe(false);
  });
});
