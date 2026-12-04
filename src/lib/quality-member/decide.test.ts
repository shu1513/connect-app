import { describe, expect, it } from "vitest";
import { connectionVerdict as verdictOf } from "./decide";
import type { RecordLine } from "./record";

const T0 = Date.UTC(2026, 11, 3, 15, 0, 0) / 1000;

/** One line every 30 seconds for each person, from `from` to `until` (seconds into the call), at the grade `gradeAt` gives. */
function lines(about: "host" | "customer", from: number, until: number, gradeAt: (second: number) => string | null): RecordLine[] {
  const made: RecordLine[] = [];
  for (let second = from, seq = 1; second < until; second += 30, seq++) {
    const grade = gradeAt(second);
    if (grade) made.push({ about, grade, memberSession: "0123456789abcdef", seq: about === "host" ? seq : 1000 + seq, seenAt: new Date((T0 + second) * 1000) });
  }
  return made;
}
const together = (minutes: number) => [{ start: T0, end: T0 + minutes * 60 }];
type Times = Array<{ start: number; end: number }>;
/** Unless a test says otherwise, each of the two was in the call exactly while both were. */
const connectionVerdict = (input: { together: Times; lines: RecordLine[]; host?: Times; customer?: Times }) => verdictOf({ callStart: T0, host: input.together, customer: input.together, ...input });
const fine = () => "excellent";

describe("the rule for a refund by itself", () => {
  it("a clear case: 8 bad minutes of 30, the customer fine all along", () => {
    const verdict = connectionVerdict({
      together: together(30),
      lines: [...lines("host", 0, 1800, (s) => (s >= 600 && s < 1080 ? "poor" : "good")), ...lines("customer", 0, 1800, fine)],
    });
    expect(verdict.refund).toBe(true);
    expect(verdict.record).toMatchObject({ togetherSeconds: 1800, knownSeconds: 1800, badSeconds: 480, periods: [{ from: 600, until: 1080 }], hostGrades: ["poor"], customerGrades: ["excellent"] });
  });

  it("5 bad minutes of 30 are not a quarter: the host decides", () => {
    const verdict = connectionVerdict({
      together: together(30),
      lines: [...lines("host", 0, 1800, (s) => (s >= 600 && s < 900 ? "poor" : "good")), ...lines("customer", 0, 1800, fine)],
    });
    expect(verdict).toMatchObject({ refund: false, why: "not_enough" });
    expect(verdict.record.badSeconds).toBe(300);
  });

  it("the customer left after 5 minutes: 2 bad minutes are enough, 1 minute is not", () => {
    const customer = lines("customer", 0, 300, () => "good");
    const two = connectionVerdict({ together: together(5), lines: [...lines("host", 0, 300, (s) => (s >= 120 && s < 240 ? "poor" : "excellent")), ...customer] });
    expect(two.refund).toBe(true);
    expect(two.record).toMatchObject({ togetherSeconds: 300, badSeconds: 120, periods: [{ from: 120, until: 240 }], customerGrades: ["good"] });
    const one = connectionVerdict({ together: together(5), lines: [...lines("host", 0, 300, (s) => (s >= 120 && s < 180 ? "poor" : "excellent")), ...customer] });
    expect(one).toMatchObject({ refund: false, why: "not_enough" });
  });

  it("a quarter of a short time together is still not enough under 2 minutes", () => {
    // 4 minutes together, 90 seconds bad: more than a quarter, less than 2 minutes.
    const verdict = connectionVerdict({ together: together(4), lines: [...lines("host", 0, 240, (s) => (s >= 60 && s < 150 ? "lost" : "good")), ...lines("customer", 0, 240, fine)] });
    expect(verdict).toMatchObject({ refund: false, why: "not_enough" });
    expect(verdict.record.badSeconds).toBe(90);
  });

  it("moments when both were bad do not count against the host", () => {
    const verdict = connectionVerdict({
      together: together(10),
      lines: [...lines("host", 0, 600, (s) => (s >= 120 && s < 420 ? "poor" : "good")), ...lines("customer", 0, 600, (s) => (s >= 120 && s < 330 ? "poor" : "good"))],
    });
    // The host was bad for 5 minutes, but for 3 and a half of them the customer was bad too: 90 seconds are left.
    expect(verdict).toMatchObject({ refund: false, why: "not_enough" });
    expect(verdict.record.badSeconds).toBe(90);
  });

  it("holes in the record: nothing is decided, however bad the rest looks", () => {
    // Nothing is known about the customer for 2 of 10 minutes.
    const verdict = connectionVerdict({
      together: together(10),
      lines: [...lines("host", 0, 600, () => "poor"), ...lines("customer", 0, 600, (s) => (s >= 300 && s < 420 ? null : "good"))],
    });
    expect(verdict).toMatchObject({ refund: false, why: "holes" });
  });

  it("no record at all, or never together", () => {
    expect(connectionVerdict({ together: together(10), lines: [] })).toMatchObject({ refund: false, why: "holes" });
    expect(connectionVerdict({ together: [], lines: lines("host", 0, 600, () => "poor") })).toMatchObject({ refund: false, why: "never_together" });
  });

  it("only the time together counts, and two bad pieces are told apart", () => {
    // Together for minutes 0 to 4 and 6 to 12. The host is bad from minute 2 to 8; the two minutes apart do not count.
    const verdict = connectionVerdict({
      together: [
        { start: T0, end: T0 + 240 },
        { start: T0 + 360, end: T0 + 720 },
      ],
      lines: [...lines("host", 0, 720, (s) => (s >= 120 && s < 480 ? "poor" : "good")), ...lines("customer", 0, 720, fine)],
    });
    expect(verdict.refund).toBe(true);
    expect(verdict.record).toMatchObject({
      togetherSeconds: 600,
      badSeconds: 240,
      periods: [
        { from: 120, until: 240 },
        { from: 360, until: 480 },
      ],
    });
  });

  it("a grade ends when the person leaves: the last poor before a drop is not carried into the new connection", () => {
    // Tom is poor for 100 seconds, confirmed last at second 90. He drops out at 100, is back at 105, and the
    // first grade of his new connection, good, arrives at 135. Maria is good all along.
    const host = [
      { start: T0, end: T0 + 100 },
      { start: T0 + 105, end: T0 + 600 },
    ];
    const verdict = connectionVerdict({
      together: host,
      host,
      customer: together(10),
      lines: [
        ...lines("host", 0, 100, () => "poor"),
        // The video service's "lost", a second after he dropped: it is about the connection that had ended.
        { about: "host", grade: "lost", memberSession: "0123456789abcdef", seq: 400, seenAt: new Date((T0 + 101) * 1000) },
        ...lines("host", 135, 600, () => "good").map((line) => ({ ...line, seq: line.seq + 500 })),
        ...lines("customer", 0, 600, () => "good"),
      ],
    });
    // 100 bad seconds, not 130 or 134: the 30 seconds after he came back are unknown, not bad.
    expect(verdict).toMatchObject({ refund: false, why: "not_enough" });
    expect(verdict.record).toMatchObject({ togetherSeconds: 595, badSeconds: 100, knownSeconds: 565 });
  });

  it("someone who was in the room before the other came keeps the grade they had", () => {
    // Tom is there from the start and is poor; Maria comes after 5 minutes. His grade from before counts at once.
    const verdict = connectionVerdict({
      together: [{ start: T0 + 300, end: T0 + 600 }],
      host: together(10),
      customer: [{ start: T0 + 300, end: T0 + 600 }],
      // (His lines fall at 285 and 315 seconds, none at 300: the first 15 seconds together rest on the earlier one.)
      lines: [...lines("host", 15, 600, () => "poor"), ...lines("customer", 300, 600, fine)],
    });
    expect(verdict.refund).toBe(true);
    // The minutes are those of the call, counted from its booked start: minute 5 to minute 10.
    expect(verdict.record).toMatchObject({ togetherSeconds: 300, badSeconds: 300, knownSeconds: 300, periods: [{ from: 300, until: 600 }] });
  });

  it("the edge: exactly a quarter and exactly 2 minutes are enough", () => {
    const verdict = connectionVerdict({ together: together(8), lines: [...lines("host", 0, 480, (s) => (s < 120 ? "poor" : "good")), ...lines("customer", 0, 480, fine)] });
    expect(verdict.refund).toBe(true);
    expect(verdict.record.badSeconds).toBe(120);
  });
});
