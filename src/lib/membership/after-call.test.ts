import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {}, schema: {} }));
vi.mock("@/lib/attendance/load", () => ({ inTheCallNow: async () => ({ host: false, customer: false, hostCame: false, customerCame: false }) }));
vi.mock("@/lib/safety/block-check", () => ({ isBlockedEitherWay: async () => false }));
vi.mock("./access", () => ({ hostForMember: async () => null, invitingFor: async () => ({ canInvite: false, byCustomer: new Map() }) }));
vi.mock("./offers", () => ({ offerOfHost: async () => null }));
vi.mock("./first-membership", () => ({
  firstMembershipFacts: async () => ({ able: false, personOpen: false, otherGoodCalls: 0 }),
  firstMembershipForm: async () => null,
  firstMembershipRead: async () => ({ hostOpen: false, openPeople: new Set(), goodCalls: 0 }),
}));
vi.mock("./room", () => ({ hostMinutes: async () => 0, promisedMinutes: async () => 0 }));

import { createAfterCallOf, createForPersonOf, FIRST_GOOD_CALLS, inviteAfterCallOf, LOW_STARS } from "./after-call";

const until = new Date("2026-12-15T23:03:00.000Z");
const can = { standing: { kind: "invite" } as const, tookPlace: true, oldStop: false, blocked: false, week: null, myStars: null };

describe("what a host is shown about her membership right after a call", () => {
  it("is the button, for a customer she can invite", () => {
    expect(inviteAfterCallOf(can)).toEqual({ kind: "invite", week: null });
  });
  it("stays for 4 and 5 stars and goes for 3 or fewer", () => {
    expect(LOW_STARS).toBe(3);
    expect(inviteAfterCallOf({ ...can, myStars: 5 })).toEqual({ kind: "invite", week: null });
    expect(inviteAfterCallOf({ ...can, myStars: 4 })).toEqual({ kind: "invite", week: null });
    expect(inviteAfterCallOf({ ...can, myStars: 3 })).toBeNull();
    expect(inviteAfterCallOf({ ...can, myStars: 1 })).toBeNull();
  });
  it("is nothing for a call that did not take place, one ended with the earlier button, or across a block", () => {
    expect(inviteAfterCallOf({ ...can, tookPlace: false })).toBeNull();
    expect(inviteAfterCallOf({ ...can, oldStop: true })).toBeNull();
    expect(inviteAfterCallOf({ ...can, blocked: true })).toBeNull();
  });
  it("is the button too when her hours have no room, with what her week must hold (plans/163)", () => {
    expect(inviteAfterCallOf({ ...can, week: 150 })).toEqual({ kind: "invite", week: 150 });
    // 3 stars or fewer still takes it away.
    expect(inviteAfterCallOf({ ...can, week: 150, myStars: 3 })).toBeNull();
  });
  it("is nothing when she cannot invite at all", () => {
    expect(inviteAfterCallOf({ ...can, standing: null })).toBeNull();
  });
  it("says so for someone invited already, whatever she rated them since", () => {
    const standing = { kind: "invited" as const, expiresAt: until, membershipId: "m", inviteId: "i" };
    expect(inviteAfterCallOf({ ...can, standing, week: 150, myStars: 2 })).toEqual({ kind: "invited", expiresAt: until });
  });
  it("is nothing for someone who is a member already", () => {
    expect(inviteAfterCallOf({ ...can, standing: { kind: "member" } as never })).toBeNull();
  });
});

describe("a host with no membership, right after a call (plans/199)", () => {
  const good = { tookPlace: true, oldStop: false, blocked: false, myStars: 5, able: true, personOpen: true, otherGoodCalls: 0 };
  it("is shown the way to make one after 4 or 5 stars, and not before she rates or after 3 or fewer", () => {
    expect(createAfterCallOf(good)).toBe(true);
    expect(createAfterCallOf({ ...good, myStars: 4 })).toBe(true);
    expect(createAfterCallOf({ ...good, myStars: null })).toBe(false);
    expect(createAfterCallOf({ ...good, myStars: 3 })).toBe(false);
  });
  it("three times, then never again: counted by her other good calls", () => {
    expect(FIRST_GOOD_CALLS).toBe(3);
    expect(createAfterCallOf({ ...good, otherGoodCalls: 2 })).toBe(true);
    expect(createAfterCallOf({ ...good, otherGoodCalls: 3 })).toBe(false);
  });
  it("not where she could not make one, or could not invite this person afterwards", () => {
    expect(createAfterCallOf({ ...good, able: false })).toBe(false);
    expect(createAfterCallOf({ ...good, personOpen: false })).toBe(false);
  });
  it("not for a call that did not take place, one ended with the earlier button, or across a block", () => {
    expect(createAfterCallOf({ ...good, tookPlace: false })).toBe(false);
    expect(createAfterCallOf({ ...good, oldStop: true })).toBe(false);
    expect(createAfterCallOf({ ...good, blocked: true })).toBe(false);
  });
});

describe("the way to a first membership on the page about a person (plans/199)", () => {
  const can = { able: true, personOpen: true, goodCalls: 0 };

  it("is shown to a host who could make one, before she has rated anyone", () => {
    expect(createForPersonOf(can)).toBe(true);
  });

  it("is shown through her first three good calls, and not after", () => {
    expect(createForPersonOf({ ...can, goodCalls: FIRST_GOOD_CALLS })).toBe(true);
    expect(createForPersonOf({ ...can, goodCalls: FIRST_GOOD_CALLS + 1 })).toBe(false);
  });

  it("is not shown where she could not make one, or could not invite this person afterwards", () => {
    expect(createForPersonOf({ ...can, able: false })).toBe(false);
    expect(createForPersonOf({ ...can, personOpen: false })).toBe(false);
  });
});
