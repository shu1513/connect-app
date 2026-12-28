import { describe, expect, it } from "vitest";
import { earnedByPerson, earnedFrom, scheduledFrom } from "./earned";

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

describe("what a host earned from each person (plans/182, part 12)", () => {
  const row = (customerId: string, currency: string, cents: number, togetherSeconds = 0, callIds: string[] = []) => ({ customerId, currency, cents, togetherSeconds, callIds });
  it("is one row for a person, as it always was, for a host with US dollars alone", () => {
    expect(earnedByPerson([row("sam", "usd", 31240, 15300, ["c1", "c2"]), row("ben", "usd", 0, 600, ["c3"])])).toEqual([
      { customerId: "sam", sums: [{ currency: "usd", cents: 31240 }], togetherSeconds: 15300, calls: 2 },
      // A charge that was given back whole: no sum at all, and the time and the call stay.
      { customerId: "ben", sums: [], togetherSeconds: 600, calls: 1 },
    ]);
    expect(earnedByPerson([])).toEqual([]);
  });
  it("adds a person's two moneys each by itself, and their time and calls once", () => {
    // Tom's price was in Australian dollars and is in US dollars now: Sam paid him in both.
    const [sam, ben] = earnedByPerson([row("sam", "usd", 8000, 3600, ["c1"]), row("ben", "aud", 2000, 900, ["c9"]), row("sam", "aud", 4000, 1800, ["c2", "c3"])]);
    expect(sam).toEqual({ customerId: "sam", sums: [{ currency: "aud", cents: 4000 }, { currency: "usd", cents: 8000 }], togetherSeconds: 5400, calls: 3 });
    expect(ben).toEqual({ customerId: "ben", sums: [{ currency: "aud", cents: 2000 }], togetherSeconds: 900, calls: 1 });
  });
  it("counts a call once that was paid in two moneys: member time of a month in the old money, added time on a card in the new", () => {
    expect(earnedByPerson([row("sam", "aud", 4000, 1800, ["c1"]), row("sam", "usd", 2000, 900, ["c1", "c2"])])[0].calls).toBe(2);
  });
});
