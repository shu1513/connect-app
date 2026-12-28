import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const getUser = vi.fn();
const getSignedIn = vi.fn();
vi.mock("@/lib/session", () => ({ getUser: () => getUser(), getSignedIn: () => getSignedIn() }));
vi.mock("@/lib/language", () => ({ viewerLanguage: async () => "en" }));
const liveForHost = vi.fn();
vi.mock("@/lib/booking/now", () => ({ liveForHost: (...args: unknown[]) => liveForHost(...args), availableAgain: vi.fn(), setAvailableNow: vi.fn(), stillHere: vi.fn() }));
vi.mock("@/lib/booking/bookings", () => ({ BookingError: class BookingError extends Error {} }));
vi.mock("@/lib/booking/available-now-said", () => ({ switchRefusalSaid: vi.fn() }));

import { GET, POST } from "./route";
import { TERMS_ONLY } from "@/lib/call-page/in-call-now";

const hana = { id: "hana", name: "Hana", email: "hana@example.test", timeZone: null, paused: false, emailVerified: true, welcomed: true, owes: { general: false, hostAgreement: false }, closed: false };
const owing = { ...hana, welcomed: false, owes: { general: false, hostAgreement: true } };
const look = (forWhom?: string) => new Request("http://localhost/api/host/now?place=tab", { headers: forWhom ? { "x-connect-for": forWhom } : {} });
const press = (forWhom?: string) => new Request("http://localhost/api/host/now", { method: "POST", headers: { "content-type": "application/json", ...(forWhom ? { "x-connect-for": forWhom } : {}) }, body: JSON.stringify({ heartbeat: true, place: "tab" }) });

beforeEach(() => {
  getUser.mockReset().mockResolvedValue(null);
  getSignedIn.mockReset().mockResolvedValue(null);
  liveForHost.mockReset().mockResolvedValue({ on: false });
});

describe("\"please sign in\" from the address the frame looks at (plans/184)", () => {
  it("says when the person the page shows is signed in and only has terms to accept", async () => {
    getSignedIn.mockResolvedValue(owing);
    for (const answer of [await GET(look("hana")), await GET(look()), await POST(press("hana"))]) {
      expect(answer.status).toBe(401);
      expect(await answer.json()).toEqual({ error: "Please sign in." });
      expect(answer.headers.get(TERMS_ONLY)).toBe("1");
    }
    expect(liveForHost).not.toHaveBeenCalled();
  });

  it("says nothing of the kind to anyone else: signed out, a closed account, an address to confirm", async () => {
    for (const person of [null, { ...owing, closed: true }, { ...owing, emailVerified: false }]) {
      getSignedIn.mockResolvedValue(person);
      for (const answer of [await GET(look("hana")), await POST(press("hana"))]) {
        expect(answer.status).toBe(401);
        expect(answer.headers.get(TERMS_ONLY)).toBeNull();
      }
    }
  });

  it("nor to a page that shows somebody else than the one who is signed in now", async () => {
    // Somebody else signed in in this browser, and has terms to accept: the page of the person before is drawn anew.
    getSignedIn.mockResolvedValue({ ...owing, id: "ben" });
    const stale = await GET(look("hana"));
    expect(stale.status).toBe(401);
    expect(stale.headers.get(TERMS_ONLY)).toBeNull();
    // And the same with nothing to accept.
    getUser.mockResolvedValue({ ...hana, id: "ben" });
    getSignedIn.mockResolvedValue({ ...hana, id: "ben" });
    const other = await GET(look("hana"));
    expect(other.status).toBe(401);
    expect(other.headers.get(TERMS_ONLY)).toBeNull();
  });

  it("someone with nothing in the way is answered as always", async () => {
    getUser.mockResolvedValue(hana);
    getSignedIn.mockResolvedValue(hana);
    const answer = await GET(look("hana"));
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ on: false });
  });
});
