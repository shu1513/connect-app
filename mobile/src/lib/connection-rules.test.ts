import { answerFor, appCheckSaid, figuresFrom, onWifi, readingFrom, type Reading } from "./connection-rules";
import { wordsIn } from "./words";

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
    // The app carries the check's two areas, and says them in the language in effect (plans/171, part 4, piece 4j).
    const words = wordsIn("en", "connection");
    for (const answer of ["good", "weak", "no_connection", "not_measured"] as const) {
      expect(words.answers[answer].title).not.toBe("");
      expect(words.answers[answer].tip).not.toBe("");
    }
    const said = appCheckSaid(words, wordsIn("en", "connection-terms"), "en");
    expect(said.before).toMatch(/camera's picture/);
    expect(said.testing).toMatch(/camera's picture/);
    expect(said.noCamera).toMatch(/camera's picture/);
    expect(words.mobileData).toMatch(/mobile data/);
  });
  it("in a language whose translation is not written yet, the check is said in English, whole", () => {
    const said = appCheckSaid(wordsIn("de", "connection"), wordsIn("de", "connection-terms"), "de");
    expect(said).toEqual(appCheckSaid(wordsIn("en", "connection"), wordsIn("en", "connection-terms"), "en"));
    expect(wordsIn("de", "connection").answers.weak.title).toBe("Your connection is weak.");
    expect(wordsIn("de", "hosting").testConnection).toBe("Test my connection");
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
