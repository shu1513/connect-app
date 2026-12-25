import { beforeEach, describe, expect, it, vi } from "vitest";

// The steps are tried with the money functions played: what each is handed, and which sentence comes back.
const money = vi.hoisted(() => ({ stopRenewal: vi.fn(), undoStop: vi.fn(), endByHost: vi.fn(), takeBackLessTime: vi.fn(), saveOffer: vi.fn(), status: "active" as string | null }));
vi.mock("server-only", () => ({}));
vi.mock("./ending", () => ({ stopRenewal: money.stopRenewal, undoStop: money.undoStop, endByHost: money.endByHost, takeBackLessTime: money.takeBackLessTime }));
vi.mock("./offers", () => ({ saveOffer: money.saveOffer }));
vi.mock("@/db", () => ({
  // The one look of this file: how the membership stands after a pause.
  db: { select: () => ({ from: () => ({ where: async () => (money.status === null ? [] : [{ status: money.status }]) }) }) },
  schema: { memberships: { id: "id", hostId: "host_id", status: "status" } },
}));
vi.mock("drizzle-orm", () => ({ and: (...parts: unknown[]) => parts, eq: (a: unknown, b: unknown) => [a, b] }));

import { endMember, pauseMember, takeBackOffer, undoPause } from "./host-steps";
import { HOST_APP_WORDS, HOST_WORDS } from "./host-words";
import { MembershipError } from "./rules";

const MEMBERSHIP = "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70";
const MONTH = "1b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71";
const HOST = "account-of-maya-made-up";
const now = new Date("2026-12-01T10:00:00.000Z");

beforeEach(() => {
  for (const played of [money.stopRenewal, money.undoStop, money.endByHost, money.takeBackLessTime, money.saveOffer]) played.mockReset().mockResolvedValue(undefined);
  money.status = "active";
});

/**
 * The website's buttons pass none of what was added for the phone app
 * (plans/45-phone-apps/13b-a-hosts-memberships.md, second piece): each step must hand the money
 * function exactly what it did before, and answer in the website's own sentence.
 */
describe("the website's buttons, which pass nothing of the app's", () => {
  it("\"Pause\" is held to no month and no effect, and says the website's three sentences", async () => {
    expect(await pauseMember({ membershipId: MEMBERSHIP, hostId: HOST, now })).toBe(HOST_WORDS.pausedAfterMonth);
    expect(money.stopRenewal).toHaveBeenCalledWith({ membershipId: MEMBERSHIP, by: "host", actorId: HOST, expected: undefined, now });
    money.status = "paused";
    expect(await pauseMember({ membershipId: MEMBERSHIP, hostId: HOST, now })).toBe(HOST_WORDS.pausedAtOnce);
    money.status = null;
    expect(await pauseMember({ membershipId: MEMBERSHIP, hostId: HOST, now })).toBe(HOST_WORDS.pausedNotRead);
  });

  it("\"End membership\" needs the \"yes\" of its question, may still take back an invitation, and says the website's sentence", async () => {
    await expect(endMember({ membershipId: MEMBERSHIP, hostId: HOST, sure: false, now })).rejects.toThrow(HOST_WORDS.confirmFirst);
    expect(money.endByHost).not.toHaveBeenCalled();
    expect(await endMember({ membershipId: MEMBERSHIP, hostId: HOST, sure: true, now })).toBe(HOST_WORDS.ended);
    expect(money.endByHost).toHaveBeenCalledWith({ membershipId: MEMBERSHIP, hostId: HOST, memberOnly: undefined, now });
  });

  it("\"Undo\" and taking an offer back say the website's sentences", async () => {
    expect(await undoPause({ membershipId: MEMBERSHIP, hostId: HOST, now })).toBe(HOST_WORDS.undone);
    expect(await takeBackOffer({ membershipId: MEMBERSHIP, hostId: HOST, offerId: "an-offer", keep: true, now })).toBe(HOST_WORDS.tookBackKept);
    expect(await takeBackOffer({ membershipId: MEMBERSHIP, hostId: HOST, offerId: "an-offer", keep: false, now })).toBe(HOST_WORDS.tookBackPaused);
    expect(money.takeBackLessTime).toHaveBeenLastCalledWith({ membershipId: MEMBERSHIP, hostId: HOST, offerId: "an-offer", keep: false, now });
  });
});

describe("a step says what it did in the language it is handed (plans/171, piece 4d)", () => {
  it("English without one; and, with nothing translated yet, English for a German reader too", async () => {
    expect(await pauseMember({ membershipId: MEMBERSHIP, hostId: HOST, now, language: "de" })).toBe(HOST_WORDS.pausedAfterMonth);
    expect(await pauseMember({ membershipId: MEMBERSHIP, hostId: HOST, forApp: true, now, language: "de" })).toBe(HOST_APP_WORDS.pausedAfterMonth);
    expect(await undoPause({ membershipId: MEMBERSHIP, hostId: HOST, now, language: "en" })).toBe(HOST_WORDS.undone);
    expect(await endMember({ membershipId: MEMBERSHIP, hostId: HOST, sure: true, forApp: true, now, language: "de" })).toBe(HOST_APP_WORDS.ended);
    // The refusal of the step itself is thrown as its entry, whatever the language: whoever catches it says it.
    await expect(endMember({ membershipId: MEMBERSHIP, hostId: HOST, sure: false, now, language: "de" })).rejects.toMatchObject({ sentence: "Nothing was ended. Press \"End membership\" and answer the question first." });
  });
});

describe("the phone app's addresses", () => {
  it("\"Pause\" hands the money function what the host was shown, and says only how the record stands", async () => {
    const expected = { monthId: MONTH, effect: "now" as const };
    money.status = "paused";
    expect(await pauseMember({ membershipId: MEMBERSHIP, hostId: HOST, expected, forApp: true, now })).toBe("They are paused now.");
    expect(money.stopRenewal).toHaveBeenCalledWith({ membershipId: MEMBERSHIP, by: "host", actorId: HOST, expected, now });
    money.status = "active";
    expect(await pauseMember({ membershipId: MEMBERSHIP, hostId: HOST, expected: { monthId: MONTH, effect: "after_month" }, forApp: true, now })).toBe("Their renewal is stopped. They are paused when this month ends.");
    money.status = null;
    expect(await pauseMember({ membershipId: MEMBERSHIP, hostId: HOST, expected, forApp: true, now })).toBe("Their renewal is stopped.");
  });

  it("a pause the money function refused is a refusal, and no sentence says it was done", async () => {
    money.stopRenewal.mockRejectedValue(new MembershipError(HOST_APP_WORDS.movedOn));
    await expect(pauseMember({ membershipId: MEMBERSHIP, hostId: HOST, expected: { monthId: MONTH, effect: "now" }, forApp: true, now })).rejects.toThrow(HOST_APP_WORDS.movedOn);
  });

  it("\"End membership\" is for a member only, and says no more than that it has ended", async () => {
    expect(await endMember({ membershipId: MEMBERSHIP, hostId: HOST, sure: true, memberOnly: true, forApp: true, now })).toBe("The membership has ended.");
    expect(money.endByHost).toHaveBeenCalledWith({ membershipId: MEMBERSHIP, hostId: HOST, memberOnly: true, now });
  });

  it("\"Undo\" and taking an offer back say the short sentences", async () => {
    expect(await undoPause({ membershipId: MEMBERSHIP, hostId: HOST, forApp: true, now })).toBe("Your pause was undone.");
    expect(await takeBackOffer({ membershipId: MEMBERSHIP, hostId: HOST, offerId: "an-offer", keep: true, forApp: true, now })).toBe("The offer was taken back. They go on with the time they had.");
    expect(await takeBackOffer({ membershipId: MEMBERSHIP, hostId: HOST, offerId: "an-offer", keep: false, forApp: true, now })).toBe("The offer was taken back. They are paused when this month ends.");
  });
});
