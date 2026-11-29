import { answerFor, APP_CHECK_WORDS, checkWords, figuresFrom, NOT_AGAIN_FOR_MS, onWifi, readingFrom, startsByItself, WORDS, type Reading } from "./connection-rules";

// What the phone's video kit hands over, once a second, about the picture it is sending: a list of entries. The
// one about the picture going out names the report the far side sent back about it.
const kitReport = (back: { at: number; lost?: unknown; trip?: unknown } | null) =>
  new Map<string, Record<string, unknown>>([
    ["out", { id: "out", type: "outbound-rtp", kind: "video", ssrc: 4242, remoteId: "back" }],
    ...(back ? ([["back", { id: "back", type: "remote-inbound-rtp", kind: "video", ssrc: 4242, timestamp: back.at, fractionLost: back.lost, roundTripTime: back.trip }]] as const) : []),
  ]);
const read = (...backs: ({ at: number; lost?: unknown; trip?: unknown } | null)[]): Reading[] => backs.map((back) => readingFrom(kitReport(back)));

describe("the website's own rule, on made-up reports as a phone hands them over", () => {
  it("good: two whole, different reports with a short round trip and next to nothing lost", () => {
    expect(answerFor(figuresFrom(true, read(null, { at: 1000, lost: 0, trip: 0.06 }, { at: 1000, lost: 0, trip: 0.06 }, { at: 2000, lost: 0.01, trip: 0.08 })))).toBe("good");
  });
  it("weak: a long round trip, or a lot lost, or a connection that had to be made again", () => {
    expect(answerFor(figuresFrom(true, read({ at: 1000, lost: 0, trip: 0.7 }, { at: 2000, lost: 0, trip: 0.9 })))).toBe("weak");
    expect(answerFor(figuresFrom(true, read({ at: 1000, lost: 0.2, trip: 0.05 }, { at: 2000, lost: 0.1, trip: 0.05 })))).toBe("weak");
    expect(answerFor(figuresFrom(true, read({ at: 1000, lost: 0, trip: 0.05 }, { at: 2000, lost: 0, trip: 0.05 }), true))).toBe("weak");
  });
  it("no connection: the video service could not be reached at all", () => {
    expect(answerFor(figuresFrom(false, []))).toBe("no_connection");
  });
  it("not measured, never good: no report came back, the same one was only read again, or a figure is missing", () => {
    expect(answerFor(figuresFrom(true, read(null, null, null)))).toBe("not_measured");
    expect(answerFor(figuresFrom(true, read({ at: 1000, lost: 0, trip: 0.05 }, { at: 1000, lost: 0, trip: 0.05 })))).toBe("not_measured");
    // A phone that does not hand over the loss, or the round trip, or says them as something that is no number.
    expect(answerFor(figuresFrom(true, read({ at: 1000, trip: 0.05 }, { at: 2000, trip: 0.05 })))).toBe("not_measured");
    expect(answerFor(figuresFrom(true, read({ at: 1000, lost: 0 }, { at: 2000, lost: 0 })))).toBe("not_measured");
    expect(answerFor(figuresFrom(true, read({ at: 1000, lost: "0", trip: "0.05" }, { at: 2000, lost: "0", trip: "0.05" })))).toBe("not_measured");
  });
  it("every answer has its sentences, and the app's own words say that the camera's picture is sent", () => {
    for (const answer of ["good", "weak", "no_connection", "not_measured"] as const) {
      expect(WORDS[answer].title).not.toBe("");
      expect(WORDS[answer].tip).not.toBe("");
    }
    expect(checkWords("app").startSmall).toMatch(/camera's picture/);
    expect(checkWords("app").testing).toMatch(/camera's picture/);
    expect(APP_CHECK_WORDS.mobileData).toMatch(/mobile data/);
  });
});

describe("whether the phone is on Wi-Fi", () => {
  it("only when the phone says so (or says it is on a cable)", () => {
    expect(onWifi("WIFI")).toBe(true);
    expect(onWifi("ETHERNET")).toBe(true);
  });
  it("mobile data, and whatever the phone cannot tell, is not Wi-Fi: the sentence about mobile data is then shown", () => {
    for (const type of ["CELLULAR", "VPN", "UNKNOWN", "NONE", "OTHER", "BLUETOOTH", "WIMAX", "", "wifi", null, undefined]) expect(onWifi(type)).toBe(false);
  });
});

describe("whether a check starts by itself on a call's screen", () => {
  const now = 1_800_000_000_000;
  const fine = { wifi: true, atFront: true, picture: true, lastFinishedAt: null, joined: false, now };
  it("once, on Wi-Fi, with the app at the front and the camera's picture there", () => {
    expect(startsByItself(fine)).toBe(true);
  });
  it("never on a connection that is not Wi-Fi: the person reads what it uses and starts it", () => {
    expect(startsByItself({ ...fine, wifi: false })).toBe(false);
  });
  it("not without a picture to send, and not with the app behind another", () => {
    expect(startsByItself({ ...fine, picture: false })).toBe(false);
    expect(startsByItself({ ...fine, atFront: false })).toBe(false);
  });
  it("not within 15 minutes of the last check finishing", () => {
    expect(startsByItself({ ...fine, lastFinishedAt: now - 1 })).toBe(false);
    expect(startsByItself({ ...fine, lastFinishedAt: now - NOT_AGAIN_FOR_MS + 1 })).toBe(false);
    expect(startsByItself({ ...fine, lastFinishedAt: now - NOT_AGAIN_FOR_MS })).toBe(true);
    // The phone's clock was set back meanwhile: the note does not hold checks off for longer than it would have.
    expect(startsByItself({ ...fine, lastFinishedAt: now + 60_000 })).toBe(false);
    expect(startsByItself({ ...fine, lastFinishedAt: now + NOT_AGAIN_FOR_MS })).toBe(true);
  });
  it("not on a call the person has already pressed \"Join\" on", () => {
    expect(startsByItself({ ...fine, joined: true })).toBe(false);
  });
});
