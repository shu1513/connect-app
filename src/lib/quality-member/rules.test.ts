import { describe, expect, it } from "vitest";
import { GRADES_PER_BATCH, readBatch, someoneInRoom } from "./rules";

const CALL = "3f0c2f0e-6a52-4c6e-9d3b-0a4f1f2b7c11";
const good = { call: CALL, about: "host-1", grade: "poor", score: 1.6, session: "abcdef0123456789", seq: 1, at: 1_800_000_000_000 };

describe("what the hidden member's program may send", () => {
  it("reads a line as the program sends it", () => {
    const read = readBatch({ grades: [good], faults: [{ call: CALL, about: "host-1", what: "media_arrived" }] });
    expect(read?.grades).toEqual([{ callId: CALL, identity: "host-1", grade: "poor", score: 1.6, memberSession: "abcdef0123456789", seq: 1, seenAt: new Date(1_800_000_000_000) }]);
    expect(read?.faults).toEqual([{ callId: CALL, identity: "host-1", what: "media_arrived" }]);
  });

  it("takes a batch with only grades, only faults, or nothing", () => {
    expect(readBatch({ grades: [good] })?.faults).toEqual([]);
    expect(readBatch({ faults: [] })?.grades).toEqual([]);
    expect(readBatch({})).toEqual({ grades: [], faults: [] });
    expect(readBatch({ grades: [good], faults: null })?.grades).toHaveLength(1);
  });

  it("keeps a line whose finer number is missing or odd, without the number", () => {
    for (const score of [undefined, null, "1.6", Number.NaN, -1, 9]) expect(readBatch({ grades: [{ ...good, score }] })?.grades[0].score).toBeNull();
  });

  it("refuses the whole batch when one line is not what the program sends", () => {
    const bad = [
      { ...good, grade: "unknown" },
      { ...good, grade: "terrible" },
      { ...good, call: "not-a-call" },
      { ...good, about: "" },
      { ...good, session: "short" },
      { ...good, session: "has spaces in it!!" },
      { ...good, seq: -1 },
      { ...good, seq: 1.5 },
      { ...good, at: "now" },
      { ...good, at: 0 },
      { ...good, at: 9e15 },
      "a string",
      null,
    ];
    for (const line of bad) expect(readBatch({ grades: [good, line] })).toBeNull();
    expect(readBatch({ faults: [{ call: CALL, about: "host-1", what: "something else" }] })).toBeNull();
  });

  it("refuses what is not a batch at all, or is too long", () => {
    for (const body of [null, "text", 7, [], [good], { grades: "many" }, { faults: {} }]) expect(readBatch(body)).toBeNull();
    expect(readBatch({ grades: Array.from({ length: GRADES_PER_BATCH + 1 }, (_, seq) => ({ ...good, seq })) })).toBeNull();
    expect(readBatch({ grades: Array.from({ length: GRADES_PER_BATCH }, (_, seq) => ({ ...good, seq })) })?.grades).toHaveLength(GRADES_PER_BATCH);
  });
});

describe("is one of the two people in the room", () => {
  const joined = (identity: string, sessionId: string) => ({ type: "participant_joined", identity, sessionId });
  const left = (identity: string, sessionId: string) => ({ type: "participant_left", identity, sessionId });
  const people = ["host-1", "customer-1"];

  it("nobody has joined", () => {
    expect(someoneInRoom([], people)).toBe(false);
    expect(someoneInRoom([{ type: "room_started", identity: null, sessionId: null }], people)).toBe(false);
  });

  it("someone joined and has not left", () => {
    expect(someoneInRoom([joined("host-1", "a")], people)).toBe(true);
    expect(someoneInRoom([joined("host-1", "a"), left("host-1", "a"), joined("customer-1", "b")], people)).toBe(true);
  });

  it("everyone who joined has left, in whatever order the messages arrived", () => {
    expect(someoneInRoom([joined("host-1", "a"), left("host-1", "a")], people)).toBe(false);
    expect(someoneInRoom([left("host-1", "a"), joined("host-1", "a")], people)).toBe(false);
  });

  it("a rejoin counts: the old connection left, the new one has not", () => {
    expect(someoneInRoom([joined("host-1", "a"), left("host-1", "a"), joined("host-1", "b")], people)).toBe(true);
  });

  it("someone who is not one of the two people does not count", () => {
    expect(someoneInRoom([joined("connect:quality-member", "m"), joined("stranger", "s")], people)).toBe(false);
  });
});
