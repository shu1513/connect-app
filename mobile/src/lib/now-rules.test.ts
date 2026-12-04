import type { AppBooking, AppNow } from "../../../src/lib/app-door/types";
import { chosenLength, hasLapsed, isNow, isNowAnswered, isPlace, keptAfter, makePlace, movesToCall, newRequests, secondsLeft } from "./now-rules";

const ID = "157202f9-5fd5-49e8-a4b7-e80af19ab4e8";
const OTHER = "3f2c1b7a-9d4e-4f6a-8b1c-2d3e4f5a6b7c";
const PERIOD = "0b0c3a52-1d7e-4c58-9a40-6f1f3b9d2e11";
const request = { id: ID, name: "Sam", photoId: null, line: "15 minutes, $20.00", rating: { average: 4.8, count: 21 }, ratingWords: null, idConfirmed: true, note: null, respondBy: "2026-11-28T12:02:00.000Z", blockSure: "Decline this call and block Sam? They will not be able to ask you for a call again." };
const off: AppNow = {
  serverNow: "2026-11-28T12:00:00.000Z",
  title: "Available now",
  intro: "For calls right away.",
  cannot: null,
  idNeeded: null,
  on: null,
  off: { heading: "You are not available right now", words: "Say for how long.", choices: [{ minutes: 30, label: "Available for 30 minutes" }] },
  lapsed: "Available now has switched off.",
  requests: { heading: "Asking for a call now (0)", empty: "Switch on availability to receive requests.", list: [] },
  words: { answerBefore: "Answer within ", answerAfter: ". ", timeUp: "Time is up.", hint: "Accepting starts the call.", accept: "Accept and start", decline: "Decline", block: "Decline and block", blockYes: "Yes", blockNo: "No", blockAgain: "Try the block again" },
  arrived: { title: "A request for a call now", words: "Someone is asking.", open: "Show it", later: "Later" },
  hereSeconds: 5,
  refreshSeconds: 3,
};
const mine: AppNow = { ...off, on: { until: "2026-11-28T12:30:00.000Z", period: PERIOD, mine: true, heading: "You are available now", line: "Keep the app open.", off: "I am no longer available" } };
const elsewhere: AppNow = { ...mine, on: { ...mine.on!, mine: false } };
const withRequest: AppNow = { ...mine, requests: { ...mine.requests, list: [request] } };

describe("what the host's screen is sent", () => {
  it("is taken when whole: off, on, and with someone waiting", () => {
    expect(isNow(off)).toBe(true);
    // For a host who has not passed the identity check: a line, and the button's words or none (plans/82, part 2).
    expect(isNow({ ...off, idNeeded: { line: "Confirm who you are to use this.", button: "Confirm who you are" } })).toBe(true);
    expect(isNow({ ...off, idNeeded: { line: "", button: null } })).toBe(false);
    expect(isNow({ ...off, idNeeded: undefined })).toBe(false);
    expect(isNow(mine)).toBe(true);
    expect(isNow(withRequest)).toBe(true);
    // A period from before periods had names has none.
    expect(isNow({ ...mine, on: { ...mine.on, period: null } })).toBe(true);
  });
  it("is not taken with a part missing, a time that is none, or a clock that would never tick", () => {
    expect(isNow(null)).toBe(false);
    expect(isNow({ ...off, serverNow: "now" })).toBe(false);
    expect(isNow({ ...off, hereSeconds: 0 })).toBe(false);
    expect(isNow({ ...off, refreshSeconds: undefined })).toBe(false);
    expect(isNow({ ...mine, on: { ...mine.on, until: "later" } })).toBe(false);
    expect(isNow({ ...mine, on: { ...mine.on, mine: "yes" } })).toBe(false);
    expect(isNow({ ...mine, on: { ...mine.on, line: "" } })).toBe(false);
    expect(isNow({ ...off, off: { ...off.off, choices: [{ minutes: "30", label: "x" }] } })).toBe(false);
    expect(isNow({ ...off, words: { ...off.words, accept: undefined } })).toBe(false);
    expect(isNow({ ...off, arrived: null })).toBe(false);
    expect(isNow({ ...withRequest, requests: { ...withRequest.requests, list: [{ ...request, id: "7" }] } })).toBe(false);
    expect(isNow({ ...withRequest, requests: { ...withRequest.requests, list: [{ ...request, respondBy: "soon" }] } })).toBe(false);
  });
  it("the answer to accepting, declining or blocking is taken only when whole", () => {
    expect(isNowAnswered({ callId: OTHER, notice: null, blockAgain: null, now: off })).toBe(true);
    expect(isNowAnswered({ callId: null, notice: "Declined.", blockAgain: ID, now: mine })).toBe(true);
    expect(isNowAnswered({ callId: "a call", notice: null, blockAgain: null, now: off })).toBe(false);
    expect(isNowAnswered({ callId: null, notice: null, blockAgain: null, now: { ...off, title: 3 } })).toBe(false);
    expect(isNowAnswered({ callId: null, notice: null, now: off })).toBe(false);
  });
});

describe("a clock counted down from the server's own now", () => {
  it("counts from what the server said, by how long ago the phone heard it", () => {
    expect(secondsLeft("2026-11-28T12:02:00.000Z", "2026-11-28T12:00:00.000Z", 0)).toBe(120);
    expect(secondsLeft("2026-11-28T12:02:00.000Z", "2026-11-28T12:00:00.000Z", 45_000)).toBe(75);
  });
  it("never goes below nothing, and a phone whose time ran backwards does not add seconds", () => {
    expect(secondsLeft("2026-11-28T12:02:00.000Z", "2026-11-28T12:00:00.000Z", 500_000)).toBe(0);
    expect(secondsLeft("2026-11-28T12:02:00.000Z", "2026-11-28T12:00:00.000Z", -60_000)).toBe(120);
  });
});

describe("a new request", () => {
  it("is one this phone has not shown yet", () => {
    expect(newRequests(new Set(), withRequest)).toEqual([ID]);
    expect(newRequests(new Set([ID]), withRequest)).toEqual([]);
    expect(newRequests(new Set([OTHER]), mine)).toEqual([]);
  });
});

describe("this phone's own period", () => {
  it("is the one that runs, only if this phone started it", () => {
    expect(keptAfter(mine)).toBe(PERIOD);
    expect(keptAfter(elsewhere)).toBeNull();
    expect(keptAfter(off)).toBeNull();
  });
  it("has lapsed when the server no longer says it runs: never shown as on from memory", () => {
    expect(hasLapsed(PERIOD, off)).toBe(true);
    expect(hasLapsed(PERIOD, { ...elsewhere, on: { ...elsewhere.on!, period: OTHER } })).toBe(true);
    expect(hasLapsed(PERIOD, mine)).toBe(false);
    // A phone that was keeping nothing has nothing that lapsed.
    expect(hasLapsed(null, off)).toBe(false);
    expect(hasLapsed(null, elsewhere)).toBe(false);
  });
});

describe("the wait for a call asked for now", () => {
  const waiting = { id: ID, role: "customer", countdown: { now: "2026-11-28T12:00:00.000Z", by: "2026-11-28T12:02:00.000Z", title: "Asking Maya…", before: "They have ", after: " to answer. ", up: "Their time is up.", words: "Keep the app open." }, call: null } as unknown as AppBooking;
  const accepted = { id: ID, role: "customer", countdown: null, call: { id: OTHER } } as unknown as AppBooking;
  it("moves on to the call when it is accepted while the countdown stood on the screen", () => {
    expect(movesToCall(waiting, accepted)).toBe(OTHER);
  });
  it("moves nobody otherwise: opened already accepted, still waiting, another request, or read by the host", () => {
    expect(movesToCall(null, accepted)).toBeNull();
    expect(movesToCall(accepted, accepted)).toBeNull();
    expect(movesToCall(waiting, waiting)).toBeNull();
    expect(movesToCall({ ...waiting, id: OTHER }, accepted)).toBeNull();
    expect(movesToCall(waiting, { ...accepted, role: "host" })).toBeNull();
  });
});

describe("the name a phone makes up for itself", () => {
  it("has the form the server takes as a place", () => {
    const name = makePlace();
    expect(isPlace(name)).toBe(true);
    expect(name).toHaveLength(24);
    expect(makePlace(() => 0)).toBe("a".repeat(24));
    expect(isPlace(makePlace(() => 0.999999))).toBe(true);
  });
  it("is not anything else", () => {
    for (const value of [null, undefined, "", "short", "with space 123", "x".repeat(65), 12345678]) expect(isPlace(value)).toBe(false);
  });
});

describe("the length chosen for a call now", () => {
  it("is a whole number of minutes, as the address carries it", () => {
    expect(chosenLength("30")).toBe(30);
    for (const value of [undefined, ["30"], "", "0", "-15", "1.5", "soon"]) expect(chosenLength(value)).toBeNull();
  });
});
