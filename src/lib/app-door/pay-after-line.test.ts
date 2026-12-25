import { describe, expect, it } from "vitest";
import { ENGLISH_ROOM, ROOM_WORDS } from "@/lib/call-page/room-words";
import { translated } from "@/lib/home/translated";
import { payAfterLineFor } from "./pay-after-line";

const endsAt = "2026-12-06T13:58:00.000Z";
const nextAt = "2026-12-06T14:00:00.000Z";
const base = { other: "Anna", endsAt, per15: "$20.00", perMinute: "$1.33" } as const;

describe("the line under the clock of a call that is paid for afterwards, for the phone app (plans/85, decisions 7 and 14)", () => {
  it("nothing ends the call: no fixed length, with the price for the one who pays, and no reason for a countdown", () => {
    const line = payAfterLineFor({ ...base, role: "customer", about: { ends: null, ahead: null } }, ENGLISH_ROOM);
    expect(line).toEqual({ line: ["No fixed length: the call goes on until one of you ends it. You pay $20.00 per 15 minutes ($1.33 a minute) for the time you are both in it."], countdown: null });
  });

  it("a booked call lies ahead: said from the first second, with both times as moments", () => {
    const line = payAfterLineFor({ ...base, role: "customer", about: { ends: null, ahead: { at: endsAt, why: "host_next", nextAt } } }, ENGLISH_ROOM);
    expect(line.line).toEqual(["This call ends at ", { clock: endsAt }, " because Anna has another call at ", { clock: nextAt }, "."]);
    expect(line.countdown).toBeNull();
    // The host reads it about herself.
    expect(payAfterLineFor({ ...base, other: "Ben", role: "host", about: { ends: null, ahead: { at: endsAt, why: "host_next", nextAt } } }, ENGLISH_ROOM).line).toEqual(["This call ends at ", { clock: endsAt }, " because you have another call at ", { clock: nextAt }, "."]);
  });

  it("the bank said no: each of the two reads their own sentence, under the clock and beside the countdown", () => {
    const ben = payAfterLineFor({ ...base, role: "customer", about: { ends: { why: "bank_no", nextAt: null }, ahead: null } }, ENGLISH_ROOM);
    expect(ben.line).toEqual(["This call ends at ", { clock: endsAt }, ": your card payment did not go through. You can pay after the call."]);
    expect(ben.countdown).toEqual(["Your card payment did not go through. You can pay after the call."]);
    const anna = payAfterLineFor({ ...base, other: "Ben", role: "host", about: { ends: { why: "bank_no", nextAt: null }, ahead: null } }, ENGLISH_ROOM);
    expect(anna.countdown).toEqual(["The customer's payment did not go through."]);
  });

  it("the call ends because a booked call is next: the countdown's reason names its time", () => {
    const line = payAfterLineFor({ ...base, role: "customer", about: { ends: { why: "customer_next", nextAt }, ahead: null } }, ENGLISH_ROOM);
    expect(line.countdown).toEqual(["You have another call at ", { clock: nextAt }, "."]);
  });

  it("a reason that only the last minutes have: the line stays what it was, the countdown has its reason", () => {
    const line = payAfterLineFor({ ...base, role: "customer", about: { ends: { why: "alone", nextAt: null }, ahead: null } }, ENGLISH_ROOM);
    expect(line.line[0]).toContain("No fixed length");
    expect(line.countdown).toEqual(["A call gets more time only while you are both in it."]);
  });

  it("a translated sentence carries its two moments where its language puts them (plans/171, piece 2l)", () => {
    // A made-up translation in another order: the next call's time first, the end of this call last.
    const madeUp = { room: translated(ROOM_WORDS, { endsOtherNextAt: [ROOM_WORDS.endsOtherNextAt, "Um {next} hat {name} einen Anruf: dieser endet um {at}."] }), language: "de" as const };
    const line = payAfterLineFor({ ...base, role: "customer", about: { ends: null, ahead: { at: endsAt, why: "host_next", nextAt } } }, madeUp);
    expect(line.line).toEqual(["Um ", { clock: nextAt }, " hat Anna einen Anruf: dieser endet um ", { clock: endsAt }, "."]);
  });
});
