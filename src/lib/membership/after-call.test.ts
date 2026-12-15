import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {}, schema: {} }));
vi.mock("@/lib/attendance/load", () => ({ inTheCallNow: async () => ({ host: false, customer: false, hostCame: false, customerCame: false }) }));
vi.mock("@/lib/safety/block-check", () => ({ isBlockedEitherWay: async () => false }));
vi.mock("./access", () => ({ hostForMember: async () => null, invitingFor: async () => ({ canInvite: false, byCustomer: new Map() }) }));
vi.mock("./offers", () => ({ offerOfHost: async () => null }));
vi.mock("./room", () => ({ roomLeft: async () => 0 }));

import { inviteAfterCallOf, LOW_STARS } from "./after-call";

const until = new Date("2026-12-15T23:03:00.000Z");
const can = { standing: { kind: "invite" } as const, tookPlace: true, oldStop: false, blocked: false, room: true, myStars: null };

describe("what a host is shown about her membership right after a call", () => {
  it("is the button, for a customer she can invite", () => {
    expect(inviteAfterCallOf(can)).toEqual({ kind: "invite" });
  });
  it("stays for 4 and 5 stars and goes for 3 or fewer", () => {
    expect(LOW_STARS).toBe(3);
    expect(inviteAfterCallOf({ ...can, myStars: 5 })).toEqual({ kind: "invite" });
    expect(inviteAfterCallOf({ ...can, myStars: 4 })).toEqual({ kind: "invite" });
    expect(inviteAfterCallOf({ ...can, myStars: 3 })).toBeNull();
    expect(inviteAfterCallOf({ ...can, myStars: 1 })).toBeNull();
  });
  it("is nothing for a call that did not take place, one ended with the earlier button, or across a block", () => {
    expect(inviteAfterCallOf({ ...can, tookPlace: false })).toBeNull();
    expect(inviteAfterCallOf({ ...can, oldStop: true })).toBeNull();
    expect(inviteAfterCallOf({ ...can, blocked: true })).toBeNull();
  });
  it("is nothing when her hours have no room, or she cannot invite at all", () => {
    expect(inviteAfterCallOf({ ...can, room: false })).toBeNull();
    expect(inviteAfterCallOf({ ...can, standing: null })).toBeNull();
  });
  it("says so for someone invited already, whatever she rated them since", () => {
    const standing = { kind: "invited" as const, expiresAt: until, membershipId: "m", inviteId: "i" };
    expect(inviteAfterCallOf({ ...can, standing, room: false, myStars: 2 })).toEqual({ kind: "invited", expiresAt: until });
  });
  it("is nothing for someone who is a member already", () => {
    expect(inviteAfterCallOf({ ...can, standing: { kind: "member" } as never })).toBeNull();
  });
});
