import { describe, expect, it } from "vitest";
import { earnedFrom, scheduledFrom } from "./earned";

const part = (status: string, shareCents = 0, needsReview = false) => ({ status, shareCents, needsReview });

describe("what a call earned its host", () => {
  it("is nothing to say while nothing is charged", () => {
    expect(earnedFrom([])).toBeNull();
    expect(earnedFrom([part("held")])).toBeNull();
    expect(earnedFrom([part("awaiting_payment")])).toBeNull();
    expect(earnedFrom([part("closed_uncharged")])).toBeNull();
  });
  it("is her share of what was charged", () => {
    expect(earnedFrom([part("charged", 3800)])).toEqual({ cents: 3800, soFar: false });
  });
  it("adds the time that was added during the call", () => {
    expect(earnedFrom([part("charged", 3800), part("charged", 1900)])).toEqual({ cents: 5700, soFar: false });
  });
  it("is nothing earned, said plainly, after a refund in full", () => {
    expect(earnedFrom([part("charged", 0)])).toEqual({ cents: 0, soFar: false });
  });
  it("is so far while another part is held, not paid, or waits for a decision", () => {
    expect(earnedFrom([part("charged", 3800), part("held")])).toEqual({ cents: 3800, soFar: true });
    expect(earnedFrom([part("charged", 3800), part("awaiting_payment")])).toEqual({ cents: 3800, soFar: true });
    expect(earnedFrom([part("charged", 3800), part("closed_uncharged", 0, true)])).toEqual({ cents: 3800, soFar: true });
  });
  it("does not count a part that ended uncharged", () => {
    expect(earnedFrom([part("charged", 3800), part("closed_uncharged")])).toEqual({ cents: 3800, soFar: false });
  });
});

describe("what a call she hosts is still to bring her", () => {
  const coming = (status: string, bookedShareCents: number, more: { kind?: string; payAfter?: boolean; inCall?: boolean } = {}) => ({ status, bookedShareCents, kind: more.kind ?? "card", payAfter: more.payAfter ?? false, inCall: more.inCall ?? true });
  it("is her share of what is held, before the call and after it", () => {
    expect(scheduledFrom([coming("held", 950)], false)).toBe(950);
    expect(scheduledFrom([coming("held", 950)], true)).toBe(950);
  });
  it("is her share of a booked call's price while its card is not confirmed, and nothing once that call is over", () => {
    expect(scheduledFrom([coming("awaiting_payment", 950)], false)).toBe(950);
    expect(scheduledFrom([coming("awaiting_payment", 950)], true)).toBe(0);
  });
  it("adds time added during the call, and leaves out what is charged or ended uncharged", () => {
    expect(scheduledFrom([coming("charged", 3800), coming("held", 1900), coming("closed_uncharged", 950)], true)).toBe(1900);
    expect(scheduledFrom([coming("charged", 3800)], true)).toBe(0);
    expect(scheduledFrom([], false)).toBe(0);
  });
  it("leaves out more time that was asked for and is not accepted, whether its card is confirmed or not", () => {
    expect(scheduledFrom([coming("held", 1872), coming("awaiting_payment", 1872, { inCall: false })], false)).toBe(1872);
    expect(scheduledFrom([coming("held", 1872), coming("held", 1872, { inCall: false })], false)).toBe(1872);
    expect(scheduledFrom([coming("held", 1872), coming("held", 1872, { inCall: true })], false)).toBe(3744);
  });
  it("is nothing for a call paid for afterwards until its money is held", () => {
    expect(scheduledFrom([coming("awaiting_payment", 0, { payAfter: true })], false)).toBe(0);
    expect(scheduledFrom([coming("awaiting_payment", 950, { payAfter: true })], true)).toBe(0);
    expect(scheduledFrom([coming("held", 950, { payAfter: true })], true)).toBe(950);
  });
  it("is nothing for a call paid from a membership, but counts time added to it by card", () => {
    expect(scheduledFrom([coming("held", 950, { kind: "member_call" })], false)).toBe(0);
    expect(scheduledFrom([coming("held", 950, { kind: "member_call" }), coming("held", 475)], false)).toBe(475);
  });
});
