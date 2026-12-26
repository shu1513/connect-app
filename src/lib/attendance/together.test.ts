import { describe, expect, it } from "vitest";
import { JOINED, LEFT } from "./calc";
import { secondsTogetherInRoom, type TogetherEvent, wereTogether } from "./together";

const HOST = "host-1";
const FAN = "fan-1";
const people = { hostId: HOST, customerId: FAN };
const joined = (identity: string, sessionId: string, time: number): TogetherEvent => ({ type: JOINED, identity, sessionId, time });
const left = (identity: string, sessionId: string, time: number): TogetherEvent => ({ type: LEFT, identity, sessionId, time });

describe("were the host and the customer in the room at the same moment", () => {
  it("yes when their connections overlap, however short", () => {
    expect(wereTogether(people, [joined(HOST, "h", 0), left(HOST, "h", 600), joined(FAN, "f", 599), left(FAN, "f", 900)], 5000)).toBe(true);
  });

  it("no when one left before the other came, or when only one of them was ever there", () => {
    expect(wereTogether(people, [joined(HOST, "h", 0), left(HOST, "h", 100), joined(FAN, "f", 100), left(FAN, "f", 900)], 5000)).toBe(false);
    expect(wereTogether(people, [joined(FAN, "f", 0), left(FAN, "f", 900)], 5000)).toBe(false);
    expect(wereTogether(people, [], 5000)).toBe(false);
  });

  it("a connection with no \"disconnected\" yet counts as lasting until now: a report seconds after the call is not turned away", () => {
    // Both are still written down as connected: the room's last messages are not in yet.
    expect(wereTogether(people, [joined(HOST, "h", 0), joined(FAN, "f", 30)], 700)).toBe(true);
    // The customer's own "disconnected" is in, the host's is not.
    expect(wereTogether(people, [joined(HOST, "h", 0), joined(FAN, "f", 30), left(FAN, "f", 600)], 700)).toBe(true);
  });

  it("the accepted weak spot: the host's \"disconnected\" arrives late, and a customer who never met her is let through meanwhile", () => {
    const before = [joined(HOST, "h", 0), joined(FAN, "f", 200), left(FAN, "f", 600)];
    // She had really left at 100, but that message is not in when he reports.
    expect(wereTogether(people, before, 700)).toBe(true);
    // Once it is in, the answer is no: staff's card then shows no time together.
    expect(wereTogether(people, [...before, left(HOST, "h", 100)], 700)).toBe(false);
  });

  it("a rejoin counts: any connection of the one with any connection of the other", () => {
    const events = [joined(HOST, "h1", 0), left(HOST, "h1", 50), joined(FAN, "f", 100), left(FAN, "f", 400), joined(HOST, "h2", 300), left(HOST, "h2", 900)];
    expect(wereTogether(people, events, 5000)).toBe(true);
  });

  it("nothing is cut to the booked time, and the order the messages arrive in does not matter", () => {
    expect(wereTogether(people, [left(FAN, "f", -60), left(HOST, "h", -30), joined(FAN, "f", -200), joined(HOST, "h", -120)], 5000)).toBe(true);
  });

  it("other people, other messages and messages without a connection are not counted", () => {
    const events: TogetherEvent[] = [joined("stranger", "s", 0), joined(FAN, "f", 0), { type: "room_finished", identity: null, sessionId: null, time: 5 }, { type: JOINED, identity: HOST, sessionId: null, time: 0 }];
    expect(wereTogether(people, events, 5000)).toBe(false);
    // A "disconnected" with no "connected" is no time in the room.
    expect(wereTogether(people, [left(HOST, "h", 500), joined(FAN, "f", 0), left(FAN, "f", 900)], 5000)).toBe(false);
  });
});

describe("how long the two were in the room together, over the whole time it was open", () => {
  // The call is booked from second 300 to second 2100; its room is open from second 0 to second 2400.
  const room = { ...people, opens: 0, closes: 2400 };
  const event = (type: string, identity: string, sessionId: string, time: number) => ({ id: `${sessionId}:${type}`, type, identity, sessionId, time });
  const visit = (identity: string, sessionId: string, from: number, to: number) => [event(JOINED, identity, sessionId, from), event(LEFT, identity, sessionId, to)];

  it("the minutes before the booked start count: four minutes together before it are four minutes", () => {
    // He came when the room opened, talked with her for four minutes and left before the start. She waited through the call.
    expect(secondsTogetherInRoom(room, [...visit(HOST, "h", 0, 2100), ...visit(FAN, "f", 0, 240)], true)).toBe(240);
    // Together from a minute before the start to two minutes after it: three minutes, not two.
    expect(secondsTogetherInRoom(room, [...visit(HOST, "h", 240, 420), ...visit(FAN, "f", 0, 2100)], true)).toBe(180);
  });

  it("nothing when they were never there at the same moment", () => {
    expect(secondsTogetherInRoom(room, [...visit(HOST, "h", 0, 100), ...visit(FAN, "f", 100, 900)], true)).toBe(0);
    expect(secondsTogetherInRoom(room, visit(FAN, "f", 0, 900), true)).toBe(0);
  });

  it("a connection of one person on two devices is not counted twice, and a connection with no end is not guessed", () => {
    expect(secondsTogetherInRoom(room, [...visit(HOST, "h1", 300, 600), ...visit(HOST, "h2", 400, 700), ...visit(FAN, "f", 300, 2100)], true)).toBe(400);
    expect(secondsTogetherInRoom(room, [event(JOINED, HOST, "h", 300), ...visit(FAN, "f", 300, 900)], true)).toBe(0);
  });
});
