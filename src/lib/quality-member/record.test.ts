import { describe, expect, it } from "vitest";
import { serverRecord, stretchesOf, type RecordLine } from "./record";

const START = Date.parse("2026-12-03T10:00:00Z");
const window = { start: new Date(START), end: new Date(START + 15 * 60_000) };
/** One line: who, the grade, and the second of the call it was seen at. */
const line = (about: string, grade: string, second: number, seq: number, memberSession = "session-one"): RecordLine => ({ about, grade, memberSession, seq, seenAt: new Date(START + second * 1000) });
/** A grade confirmed every 30 seconds from one second of the call to another. */
function held(about: string, grade: string, from: number, until: number, firstSeq: number): RecordLine[] {
  const lines: RecordLine[] = [];
  for (let second = from, seq = firstSeq; second < until; second += 30, seq++) lines.push(line(about, grade, second, seq));
  return lines;
}

describe("the server's record of a call", () => {
  it("a call with no line is all unknown", () => {
    const record = serverRecord({ ...window, lines: [] });
    expect(record.any).toBe(false);
    expect(record.host.unknown).toBe(900);
    expect(record.customer.unknown).toBe(900);
    expect(record.bothKnownSeconds).toBe(0);
    expect(record.hostBadCustomerFineSeconds).toBe(0);
  });

  it("a grade holds until the next line about that person", () => {
    const record = serverRecord({ ...window, lines: [line("host", "excellent", 0, 1), line("host", "poor", 20, 2), line("host", "good", 30, 3)] });
    expect(record.host.excellent).toBe(20);
    expect(record.host.poor).toBe(10);
  });

  it("a grade that is not confirmed holds for 45 seconds and no longer: the rest is unknown", () => {
    const record = serverRecord({ ...window, lines: [line("host", "good", 0, 1)] });
    expect(record.host.good).toBe(45);
    expect(record.host.unknown).toBe(855);
  });

  it("a grade confirmed every 30 seconds holds the whole time", () => {
    const record = serverRecord({ ...window, lines: held("host", "good", 0, 900, 1) });
    expect(record.host.good).toBe(900);
    expect(record.host.unknown).toBe(0);
  });

  it("counts the host's bad time only while the customer's connection was fine", () => {
    const lines = [
      // The host: good for 5 minutes, poor for 4, lost for 1, good again.
      ...held("host", "good", 0, 300, 1),
      ...held("host", "poor", 300, 540, 100),
      ...held("host", "lost", 540, 600, 200),
      ...held("host", "good", 600, 900, 300),
      // The customer: excellent, but poor herself during the host's fifth and sixth bad minute.
      ...held("customer", "excellent", 0, 540, 1),
      ...held("customer", "poor", 540, 660, 100),
      ...held("customer", "excellent", 660, 900, 200),
    ];
    const record = serverRecord({ ...window, lines });
    expect(record.host.poor).toBe(240);
    expect(record.host.lost).toBe(60);
    expect(record.bothKnownSeconds).toBe(900);
    // 300 seconds bad in all; the last 60 of them the customer was bad too.
    expect(record.hostBadCustomerFineSeconds).toBe(240);
  });

  it("time for which the customer's grade is not known does not count against the host", () => {
    const lines = [...held("host", "poor", 0, 300, 1), ...held("customer", "good", 0, 120, 1)];
    const record = serverRecord({ ...window, lines });
    // The host's last line is at second 270 and holds until 315; the customer's is at second 90 and holds until 135.
    expect(record.host.poor).toBe(315);
    expect(record.bothKnownSeconds).toBe(135);
    expect(record.hostBadCustomerFineSeconds).toBe(135);
  });

  it("a line that arrived twice counts once, and the order of arrival does not matter", () => {
    const lines = [...held("host", "poor", 0, 300, 1), ...held("customer", "good", 0, 300, 1)];
    const once = serverRecord({ ...window, lines });
    const twice = serverRecord({ ...window, lines: [...lines].reverse().concat(lines) });
    expect(twice).toEqual(once);
  });

  it("lines of a second connection of the hidden member are counted with the first", () => {
    const lines = [...held("host", "good", 0, 120, 1, ), ...held("host", "good", 120, 300, 1).map((one) => ({ ...one, memberSession: "session-two" }))];
    expect(serverRecord({ ...window, lines }).host.good).toBe(315);
  });

  it("nothing outside the call's time is counted", () => {
    const stretches = stretchesOf([line("host", "good", -60, 1), line("host", "poor", -20, 2), line("host", "good", 890, 3)], window);
    expect(stretches).toEqual([
      { from: START, until: START + 25_000, grade: "poor" },
      { from: START + 890_000, until: START + 900_000, grade: "good" },
    ]);
  });

  it("a word that is not a grade is never counted", () => {
    expect(serverRecord({ ...window, lines: [line("host", "unknown", 0, 1), line("host", "terrible", 10, 2)] }).host.reported).toBe(0);
  });
});

describe("a grade ends when the person leaves the call (plans/173)", () => {
  const stay = (from: number, until: number) => ({ from: START + from * 1000, until: START + until * 1000 });

  it("the last grade before a drop is not carried past the drop", () => {
    // Poor from the start, last confirmed at 2:00, gone at 2:10: without the stay it would count 2:45.
    const lines = held("host", "poor", 0, 121, 1);
    expect(serverRecord({ ...window, lines }).host.poor).toBe(165);
    const record = serverRecord({ ...window, lines, there: { host: [stay(0, 130)], customer: [] } });
    expect(record.host.poor).toBe(130);
    expect(record.host.unknown).toBe(770);
  });

  it("what was seen between two stays counts for neither, and stays that overlap count once", () => {
    const lines = [...held("host", "good", 0, 300, 1), ...held("customer", "good", 0, 300, 100)];
    const record = serverRecord({ ...window, lines, there: { host: [stay(0, 60), stay(120, 180)], customer: [stay(0, 100), stay(50, 200)] } });
    expect(record.host.good).toBe(120);
    expect(record.customer.good).toBe(200);
    expect(record.bothKnownSeconds).toBe(120);
  });

  it("a person the video service never saw connected has no grade at all", () => {
    const record = serverRecord({ ...window, lines: held("host", "good", 0, 300, 1), there: { host: [], customer: [] } });
    expect(record.any).toBe(true);
    expect(record.host.reported).toBe(0);
  });
});
