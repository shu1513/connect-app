import type { AppOwed, AppOwedList } from "../../../src/lib/app-door/types";
import { afterObjecting, isOwed, isOwedList } from "./owed-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const ID = "0b7e1d0e-6f6f-4b0e-9d2c-3a1f5c7e9a11";
const UNREACHABLE = `Cannot reach ${APP_NAME}. Check your connection and try again.`;
const list = (over: Partial<AppOwedList> = {}): AppOwedList => ({
  title: "Money you owe back, or that was taken back",
  entries: [{ id: ID, words: [`$12.38 is owed back: you had collected your share of a payment that ${APP_NAME} then refunded. ${APP_NAME} asks Stripe to take it from your Stripe balance from `, { time: "2026-12-14T18:00:00.000Z" }, "."], read: "Read about this" }],
  ...over,
});
const owed = (over: Partial<AppOwed> = {}): AppOwed => ({
  id: ID,
  title: "Money owed back after a refund",
  lines: [
    [`${APP_NAME} has given Ben `, { bold: "$20.00" }, " back for the payment for your call with Ben on ", { time: "2026-11-23T20:00:00.000Z" }, `. You had already collected your share of that payment, so the money came from ${APP_NAME}.`],
    ["From ", { time: "2026-12-14T18:00:00.000Z" }, `, ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`],
  ],
  write: null,
  dispute: null,
  object: { label: `If you think this is wrong, tell us why. Nothing is taken until a person at ${APP_NAME} has answered you.`, button: "I think this is wrong", min: 10, max: 2000 },
  ...over,
});

describe("money a host owes back, in the app", () => {
  it("a whole list is taken", () => {
    expect(isOwedList(list())).toBe(true);
    expect(isOwedList(list({ entries: [...list().entries, { id: ID, words: ["$4.00 is being taken back now."], read: "Read about this" }] }))).toBe(true);
  });

  it("a list that is not whole is not taken: no heading, no entry, or an entry without its number, its sentence or its link's words", () => {
    for (const broken of [null, [], "x", {}, { ...list(), title: "" }, { ...list(), entries: [] }, { ...list(), entries: "one" }]) expect(isOwedList(broken)).toBe(false);
    const [entry] = list().entries;
    for (const part of [{ id: "12" }, { id: "../x" }, { words: [] }, { words: "owed" }, { words: [{ time: "not a moment" }] }, { read: "" }, { read: 3 }]) expect(isOwedList({ ...list(), entries: [{ ...entry, ...part }] })).toBe(false);
  });

  it("a whole take-back is taken: with the box, without it, and with the line about writing to Connect", () => {
    expect(isOwed(owed())).toBe(true);
    expect(isOwed(owed({ object: null }))).toBe(true);
    expect(isOwed(owed({ object: null, write: "If you think this is wrong, write to support@connect.example." }))).toBe(true);
  });

  it("one after a lost bank dispute carries the way to that dispute's screen, whole or not at all", () => {
    expect(isOwed(owed({ dispute: { id: "du_1TomsDispute", read: "Read about this dispute" } }))).toBe(true);
    for (const broken of [undefined, "du_1TomsDispute", {}, { id: "du_1TomsDispute" }, { id: "du_1TomsDispute", read: "" }, { id: "../x", read: "Read about this dispute" }, { id: 7, read: "Read about this dispute" }]) expect(isOwed({ ...owed(), dispute: broken })).toBe(false);
  });

  it("a take-back that is not whole is treated as not reached", () => {
    for (const broken of [null, [], "x", {}, { ...owed(), id: "7" }, { ...owed(), title: "" }, { ...owed(), lines: [] }, { ...owed(), lines: [[]] }, { ...owed(), lines: ["a sentence"] }, { ...owed(), lines: [[{ bold: 3 }]] }, { ...owed(), write: "" }, { ...owed(), write: undefined }, { ...owed(), object: undefined }])
      expect(isOwed(broken)).toBe(false);
    const box = owed().object!;
    for (const part of [{ label: "" }, { button: "" }, { min: "10" }, { max: null }, { min: -1 }, { min: 3000 }]) expect(isOwed({ ...owed(), object: { ...box, ...part } })).toBe(false);
  });

  it("after a press: the server's sentence when it took the objection, and what she typed is no longer kept", () => {
    const taken = `We have your objection. Nothing is taken until a person at ${APP_NAME} has answered you.`;
    expect(afterObjecting({ ok: true, data: { said: taken } }, "no box", UNREACHABLE)).toEqual({ said: taken, keepText: false, keepScreen: false });
  });

  it("the press was taken, and then the reading did not reach Connect: the old screen with its box does not stay, and the confirmation is said", () => {
    const taken = `We have your objection. Nothing is taken until a person at ${APP_NAME} has answered you.`;
    expect(afterObjecting({ ok: true, data: { said: taken } }, "not reached", UNREACHABLE)).toEqual({ said: taken, keepText: false, keepScreen: false });
  });

  it("after a press that was refused: the server's own sentence, and what she typed stays", () => {
    const short = "Please say in a sentence or two why you think this is wrong.";
    expect(afterObjecting({ ok: false, code: "not_valid", message: short }, "box", UNREACHABLE)).toEqual({ said: short, keepText: true, keepScreen: true });
    // Also when the reading after it did not reach Connect: she can put her text right in the box that is still there.
    expect(afterObjecting({ ok: false, code: "not_valid", message: short }, "not reached", UNREACHABLE)).toEqual({ said: short, keepText: true, keepScreen: true });
    const already = "We already have your objection. Nothing is taken until we have answered you.";
    expect(afterObjecting({ ok: false, code: "not_valid", message: already }, "no box", UNREACHABLE)).toEqual({ said: already, keepText: true, keepScreen: true });
  });

  it("after a press with no answer: said only while the box is still offered, and what she typed stays", () => {
    const lost = { ok: false as const, code: "unreachable" as const, message: UNREACHABLE };
    expect(afterObjecting(lost, "box", UNREACHABLE)).toEqual({ said: UNREACHABLE, keepText: true, keepScreen: true });
    // The reading got no answer either: the screen stays as it was, with her text in its box.
    expect(afterObjecting(lost, "not reached", UNREACHABLE)).toEqual({ said: UNREACHABLE, keepText: true, keepScreen: true });
    // The box is gone: the objection was taken after all, and the screen itself says where things stand.
    expect(afterObjecting(lost, "no box", UNREACHABLE)).toEqual({ said: null, keepText: true, keepScreen: true });
    // An answer that says nothing is no answer.
    expect(afterObjecting({ ok: true, data: {} }, "box", UNREACHABLE)).toEqual({ said: UNREACHABLE, keepText: true, keepScreen: true });
    expect(afterObjecting({ ok: true, data: { said: "" } }, "no box", UNREACHABLE)).toEqual({ said: null, keepText: true, keepScreen: true });
  });
});
