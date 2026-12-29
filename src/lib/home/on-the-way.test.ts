import { describe, expect, it } from "vitest";
import { chosenWhole, readBookingWay, WAY_WORDS } from "./on-the-way";
import { say } from "./say";

const NOW = new Date("2026-12-18T12:00:00Z");
const LATER = "2026-12-24T23:00:00.000Z";

describe("the host's page someone is heading for", () => {
  it("reads her handle, the chosen time and its length", () => {
    expect(readBookingWay(`/@maya?length=30&start=${encodeURIComponent(LATER)}#request`, NOW)).toEqual({ handle: "maya", start: LATER, minutes: 30 });
  });

  it("reads her handle alone when no time was chosen, and for a call now", () => {
    expect(readBookingWay("/@maya", NOW)).toEqual({ handle: "maya", start: null, minutes: null });
    // An address from before 28 December 2026, in an email or a link that is already out.
    expect(readBookingWay("/h/maya", NOW)).toEqual({ handle: "maya", start: null, minutes: null });
    expect(readBookingWay("/@maya?length=30", NOW)).toEqual({ handle: "maya", start: null, minutes: null });
    expect(readBookingWay(`/@maya/now?length=15&start=${encodeURIComponent(LATER)}`, NOW)).toEqual({ handle: "maya", start: null, minutes: null });
  });

  it("shows no time that has passed, is no moment, or has no real length", () => {
    for (const query of ["length=30&start=2026-12-18T11%3A00%3A00.000Z", "length=30&start=soon", `length=0&start=${LATER}`, `length=361&start=${LATER}`, `length=7.5&start=${LATER}`, `start=${LATER}`]) {
      expect(readBookingWay(`/@maya?${query}`, NOW)).toEqual({ handle: "maya", start: null, minutes: null });
    }
  });

  it("is nothing for any other page", () => {
    for (const next of ["/", "/host", "/@maya/book?kept=1", "/@maya/membership", "/h/", "/calls/1", "https://evil.example/@maya", "//evil.example/@maya"]) {
      expect(readBookingWay(next, NOW)).toBeNull();
    }
  });
});

describe("a chosen time, as the phone apps hand it over", () => {
  it("is whole with a moment to come and a real length, as a number or as text", () => {
    expect(chosenWhole(LATER, 30, NOW)).toEqual({ start: LATER, minutes: 30 });
    expect(chosenWhole("2026-12-24T23:00:00Z", "45", NOW)).toEqual({ start: LATER, minutes: 45 });
  });

  it("is nothing otherwise", () => {
    for (const [start, length] of [[LATER, ""], [LATER, null], [LATER, "30 minutes"], [undefined, 30], [["x"], 30], ["2026-12-18T12:00:00Z", 30], ["+275760-09-13T00:00:00.000Z", 30]] as const) {
      expect(chosenWhole(start, length, NOW)).toBeNull();
    }
  });
});

describe("the words on the way", () => {
  it("name the host, in the founder's words", () => {
    expect(say(WAY_WORDS.signUp, { host: "Maya Lopez" }, "en")).toBe("Sign up to book a call with Maya Lopez");
    expect(say(WAY_WORDS.signIn, { host: "Maya Lopez" }, "en")).toBe("Sign in to book a call with Maya Lopez");
  });

  it("say where the email's link leads, and never to sign in afterwards", () => {
    expect(say(WAY_WORDS.checkEmailBooking, { host: "Maya Lopez" }, "en")).toBe("We have sent you an email. Open the link in it within one hour to continue booking with Maya Lopez.");
    expect(WAY_WORDS.checkEmail).toBe("We have sent you an email. Open the link in it within one hour to confirm your address.");
  });
});
