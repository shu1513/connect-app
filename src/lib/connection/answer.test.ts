import { describe, expect, it } from "vitest";
import { answerFor, figuresFrom, LIMITS, readingFrom, type Reading } from "./answer";

const report = (madeAt: number, roundTripSeconds: number | null, lossShare: number | null): Reading => ({ report: { madeAt, roundTripSeconds, lossShare } });
const none: Reading = { report: null };

describe("figuresFrom", () => {
  it("averages the round trip and the loss over the reports", () => {
    const figures = figuresFrom(true, [none, report(1000, 0.05, 0), report(2000, 0.15, 0.02), report(3000, 0.1, 0.04)]);
    expect(figures.reports).toBe(3);
    expect(figures.roundTripSeconds).toBeCloseTo(0.1);
    expect(figures.lossShare).toBeCloseTo(0.02);
  });
  it("counts a report once, however many times it was read", () => {
    const figures = figuresFrom(true, [report(1000, 0.1, 0), report(1000, 0.1, 0), report(1000, 0.1, 0), report(2000, 0.3, 0.1)]);
    expect(figures.reports).toBe(2);
    expect(figures.roundTripSeconds).toBeCloseTo(0.2);
    expect(figures.lossShare).toBeCloseTo(0.05);
  });
  it("treats broken figures as not said, never as zero", () => {
    const figures = figuresFrom(true, [report(1000, Number.NaN, -1), report(2000, Infinity, 7), report(3000, 99, null), report(Number.NaN, 0.1, 0)]);
    expect(figures).toEqual({ connected: true, interrupted: false, reports: 0, roundTripSeconds: null, lossShare: null });
  });
  it("only counts a report that carried both figures", () => {
    // One whole report and one with nothing usable in it.
    expect(figuresFrom(true, [report(1000, 0.05, 0), report(2000, null, null)]).reports).toBe(1);
    // One with only the round trip, one with only the loss: neither is whole.
    const split = figuresFrom(true, [report(1000, 0.05, null), report(2000, null, 0)]);
    expect(split).toEqual({ connected: true, interrupted: false, reports: 0, roundTripSeconds: 0.05, lossShare: 0 });
  });
  it("has nothing to say when no report came back", () => {
    expect(figuresFrom(true, [none, none])).toEqual({ connected: true, interrupted: false, reports: 0, roundTripSeconds: null, lossShare: null });
    expect(figuresFrom(false, [])).toEqual({ connected: false, interrupted: false, reports: 0, roundTripSeconds: null, lossShare: null });
  });
});

describe("answerFor", () => {
  const fine = { connected: true, interrupted: false, reports: 5, roundTripSeconds: 0.08, lossShare: 0.001 };
  it("good: connected, enough reports, and both figures fine", () => {
    expect(answerFor(fine)).toBe("good");
    expect(answerFor({ ...fine, roundTripSeconds: LIMITS.roundTripSeconds, lossShare: LIMITS.lossShare })).toBe("good");
  });
  it("weak: one bad figure is enough", () => {
    expect(answerFor({ ...fine, roundTripSeconds: 0.41 })).toBe("weak");
    expect(answerFor({ ...fine, lossShare: 0.031 })).toBe("weak");
    // Also when the other figure is missing, or there is only one report.
    expect(answerFor({ connected: true, interrupted: false, reports: 1, roundTripSeconds: 0.9, lossShare: null })).toBe("weak");
    expect(answerFor({ connected: true, interrupted: false, reports: 1, roundTripSeconds: null, lossShare: 0.2 })).toBe("weak");
  });
  it("could not connect: whatever else is said", () => {
    expect(answerFor({ ...fine, connected: false })).toBe("no_connection");
  });
  it("not measured: something missing is never taken to be good", () => {
    expect(answerFor({ ...fine, lossShare: null })).toBe("not_measured");
    expect(answerFor({ ...fine, roundTripSeconds: null })).toBe("not_measured");
    expect(answerFor({ ...fine, reports: 1 })).toBe("not_measured");
    expect(answerFor({ connected: true, interrupted: false, reports: 0, roundTripSeconds: null, lossShare: null })).toBe("not_measured");
  });
  it("not measured: one whole report plus scraps is not enough, and broken numbers never pass as good", () => {
    expect(answerFor(figuresFrom(true, [report(1000, 0.05, 0), report(2000, null, null)]))).toBe("not_measured");
    expect(answerFor(figuresFrom(true, [report(1000, 0.05, null), report(2000, null, 0)]))).toBe("not_measured");
    expect(answerFor({ connected: true, interrupted: false, reports: 5, roundTripSeconds: Number.NaN, lossShare: Number.NaN })).toBe("not_measured");
    expect(answerFor({ connected: true, interrupted: false, reports: Number.NaN, roundTripSeconds: 0.05, lossShare: 0 })).toBe("not_measured");
  });
  it("good: two whole reports, both fine", () => {
    expect(answerFor(figuresFrom(true, [report(1000, 0.05, 0), report(2000, 0.07, 0.01)]))).toBe("good");
  });
  it("a connection that dropped or had to reconnect during the test is weak, however good the reports before it were", () => {
    const fineReports = [report(1000, 0.05, 0), report(2000, 0.07, 0.01), report(3000, 0.06, 0)];
    expect(answerFor(figuresFrom(true, fineReports))).toBe("good");
    expect(answerFor(figuresFrom(true, fineReports, true))).toBe("weak");
    expect(answerFor(figuresFrom(true, [], true))).toBe("weak");
    // Never having got through at all is still its own answer.
    expect(answerFor(figuresFrom(false, [], true))).toBe("no_connection");
  });
});

describe("readingFrom", () => {
  // What a browser, or a phone's video kit, hands over: a list of entries, each with a name of its own.
  const entries = (...list: Record<string, unknown>[]) => new Map(list.map((entry, index) => [String(entry.id ?? index), entry]));
  const out = { id: "out-1", type: "outbound-rtp", kind: "video", ssrc: 77, remoteId: "back-1" };
  const back = { id: "back-1", type: "remote-inbound-rtp", kind: "video", ssrc: 77, timestamp: 5000, fractionLost: 0.01, roundTripTime: 0.08 };

  it("reads the far side's report about the picture going out: when it arrived, the loss and the round trip", () => {
    expect(readingFrom(entries(out, back))).toEqual({ report: { madeAt: 5000, lossShare: 0.01, roundTripSeconds: 0.08 } });
  });
  it("finds that report by its name, or by the number of the stream when the name is not said", () => {
    expect(readingFrom(entries(out, { ...back, ssrc: 1 })).report?.madeAt).toBe(5000);
    expect(readingFrom(entries({ ...out, remoteId: undefined }, { ...back, id: "another-name" })).report?.madeAt).toBe(5000);
    // An older way of saying "video".
    expect(readingFrom(entries({ ...out, kind: undefined, mediaType: "video" }, back)).report?.madeAt).toBe(5000);
  });
  it("is not misled by the sound's report, or by a report about another stream", () => {
    const sound = { id: "back-2", type: "remote-inbound-rtp", kind: "audio", ssrc: 78, timestamp: 9000, fractionLost: 0.5, roundTripTime: 2 };
    expect(readingFrom(entries(out, back, sound))).toEqual({ report: { madeAt: 5000, lossShare: 0.01, roundTripSeconds: 0.08 } });
    expect(readingFrom(entries(out, sound))).toEqual({ report: null });
  });
  it("has no report while none has come back, or when nothing is being sent", () => {
    expect(readingFrom(entries(out))).toEqual({ report: null });
    expect(readingFrom(entries())).toEqual({ report: null });
  });
  it("a figure that is not said, or is not a number, is \"not said\", never zero: such a report cannot make an answer good", () => {
    const scraps = readingFrom(entries(out, { ...back, fractionLost: undefined, roundTripTime: "0.08" }));
    expect(scraps).toEqual({ report: { madeAt: 5000, lossShare: null, roundTripSeconds: null } });
    const noTime = readingFrom(entries(out, { ...back, timestamp: undefined }));
    expect(figuresFrom(true, [noTime, noTime]).reports).toBe(0);
    expect(answerFor(figuresFrom(true, [scraps, noTime]))).toBe("not_measured");
  });
  it("a second of readings, as a test takes them: the same report read twice counts once", () => {
    const later = { ...back, timestamp: 6000, fractionLost: 0, roundTripTime: 0.1 };
    const readings = [readingFrom(entries(out)), readingFrom(entries(out, back)), readingFrom(entries(out, back)), readingFrom(entries(out, later))];
    expect(figuresFrom(true, readings).reports).toBe(2);
    expect(answerFor(figuresFrom(true, readings))).toBe("good");
  });
});
