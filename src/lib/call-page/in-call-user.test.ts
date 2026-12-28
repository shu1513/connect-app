import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const getSignedIn = vi.fn();
vi.mock("@/lib/session", () => ({ getSignedIn: () => getSignedIn() }));

import { markInCall, inCallNow, staysInCall, TERMS_ONLY } from "./in-call-now";
import { owesOnlyTerms, turnedAwaySaid, userInCall } from "./in-call-user";

const maria = { id: "u1", name: "Maria", email: "maria@example.test", timeZone: null, paused: false, emailVerified: true, welcomed: true, owes: { general: false, hostAgreement: false }, closed: false };
const owing = { ...maria, welcomed: false, owes: { general: true, hostAgreement: false } };

beforeEach(() => {
  getSignedIn.mockReset().mockResolvedValue(maria);
});

describe("who is asking, at the addresses a call's own screen needs (plans/184)", () => {
  it("is the signed-in person, also with terms still to accept, and also when paused", async () => {
    expect(await userInCall()).toBe(maria);
    getSignedIn.mockResolvedValue(owing);
    expect(await userInCall()).toBe(owing);
    getSignedIn.mockResolvedValue({ ...maria, paused: true });
    expect((await userInCall())?.id).toBe("u1");
  });

  it("is nobody without a sign-in, with a closed account, or with an address that is not confirmed", async () => {
    for (const person of [null, { ...maria, closed: true }, { ...maria, emailVerified: false }, { ...owing, closed: true }, { ...owing, emailVerified: false }]) {
      getSignedIn.mockResolvedValue(person);
      expect(await userInCall()).toBeNull();
    }
  });
});

describe("what someone is told who was turned away (plans/184)", () => {
  it("\"Please sign in.\" only to someone who is not signed in", async () => {
    getSignedIn.mockResolvedValue(null);
    expect(await turnedAwaySaid("en")).toBe("Please sign in.");
    // (A closed account is answered exactly like nobody.)
    getSignedIn.mockResolvedValue({ ...maria, closed: true });
    expect(await turnedAwaySaid("en")).toBe("Please sign in.");
  });

  it("someone signed in with terms to accept is told that", async () => {
    getSignedIn.mockResolvedValue(owing);
    expect(await turnedAwaySaid("en")).toBe("Please accept the current terms to carry on.");
  });

  it("and someone whose address is not confirmed, that", async () => {
    getSignedIn.mockResolvedValue({ ...maria, emailVerified: false });
    expect(await turnedAwaySaid("en")).toBe("Please confirm your email address first. Open the link in the email we sent you.");
  });
});

describe("whether terms to accept are the only thing in the way (plans/184)", () => {
  it("names the person then, and nobody otherwise", async () => {
    getSignedIn.mockResolvedValue(owing);
    expect(await owesOnlyTerms()).toBe("u1");
    for (const person of [null, maria, { ...maria, paused: true }, { ...owing, closed: true }, { ...owing, emailVerified: false }]) {
      getSignedIn.mockResolvedValue(person);
      expect(await owesOnlyTerms()).toBeNull();
    }
  });
});

describe("whether the frame leaves the page as it is on \"please sign in\"", () => {
  const answer = (terms: string | null) => ({ headers: { get: (name: string) => (name === TERMS_ONLY ? terms : null) } });

  it("only in a call, and only when the answer says that terms are all that is in the way", () => {
    markInCall(true);
    expect(staysInCall(answer("1"))).toBe(true);
    // Signed out somewhere else, or somebody else signed in: drawn anew in a call too.
    expect(staysInCall(answer(null))).toBe(false);
    markInCall(false);
    expect(staysInCall(answer("1"))).toBe(false);
    expect(staysInCall(answer(null))).toBe(false);
  });
});

describe("whether this tab is in a call", () => {
  it("is what the call's screen last said", () => {
    expect(inCallNow()).toBe(false);
    markInCall(true);
    expect(inCallNow()).toBe(true);
    markInCall(false);
    expect(inCallNow()).toBe(false);
  });
});
