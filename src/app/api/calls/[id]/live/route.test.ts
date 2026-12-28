import { beforeEach, describe, expect, it, vi } from "vitest";

// The address itself, with the two things it asks stood in for: who is signed in, and where the call stands.
vi.mock("server-only", () => ({}));
const getSignedIn = vi.fn();
const liveFor = vi.fn();
vi.mock("@/lib/session", () => ({ getSignedIn: () => getSignedIn() }));
vi.mock("@/lib/call-page/live", () => ({ liveFor: (userId: string, callId: string) => liveFor(userId, callId) }));
vi.mock("@/lib/language", () => ({ viewerLanguage: async () => "en" }));

import { GET } from "./route";

const CALL = "11111111-1111-4111-8111-111111111111";
const maria = { id: "u1", name: "Maria", email: "maria@example.test", timeZone: null, paused: false, emailVerified: true, welcomed: true, owes: { general: false, hostAgreement: false }, closed: false };
const live = { paymentStatus: "held", cancelled: false, safetyEnded: false, startsAt: "2026-12-28T00:00:00.000Z", endsAt: "2026-12-28T00:40:00.000Z", serverNow: "2026-12-28T00:29:00.000Z", extension: null, lastExtension: null, addTime: null, payAfter: null };
const ask = async () => {
  const response = await GET(new Request(`https://connect.example/api/calls/${CALL}/live`), { params: Promise.resolve({ id: CALL }) } as never);
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
};

beforeEach(() => {
  getSignedIn.mockReset().mockResolvedValue(maria);
  liveFor.mockReset().mockResolvedValue(live);
});

describe("where a call stands, for its own screen (plans/184)", () => {
  it("answers one of the call's two people", async () => {
    expect(await ask()).toEqual({ status: 200, body: live });
    expect(liveFor).toHaveBeenCalledWith("u1", CALL);
  });

  it("goes on answering her when new terms take effect in the middle of the call", async () => {
    // The general documents, a new Host Agreement, or both: the end the server moved must still reach her screen.
    for (const owes of [{ general: true, hostAgreement: false }, { general: false, hostAgreement: true }, { general: true, hostAgreement: true }]) {
      getSignedIn.mockResolvedValue({ ...maria, welcomed: false, owes });
      expect(await ask()).toEqual({ status: 200, body: { ...live } });
    }
    expect(liveFor).toHaveBeenCalledTimes(3);
  });

  it("and a paused person, who may still be in the call", async () => {
    getSignedIn.mockResolvedValue({ ...maria, paused: true });
    expect((await ask()).status).toBe(200);
  });

  it("whose call it is is checked as always: terms to accept open nobody else's call", async () => {
    getSignedIn.mockResolvedValue({ ...maria, welcomed: false, owes: { general: true, hostAgreement: false } });
    liveFor.mockResolvedValue(null);
    expect(await ask()).toEqual({ status: 404, body: { error: "Call not found." } });
  });

  it("nobody, a closed account and an unconfirmed address are turned away, and the call is not read", async () => {
    getSignedIn.mockResolvedValue(null);
    expect(await ask()).toEqual({ status: 401, body: { error: "Please sign in." } });
    getSignedIn.mockResolvedValue({ ...maria, closed: true });
    expect(await ask()).toEqual({ status: 401, body: { error: "Please sign in." } });
    getSignedIn.mockResolvedValue({ ...maria, emailVerified: false });
    expect(await ask()).toEqual({ status: 401, body: { error: "Please confirm your email address first. Open the link in the email we sent you." } });
    expect(liveFor).not.toHaveBeenCalled();
  });
});
