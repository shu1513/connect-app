import { describe, expect, it } from "vitest";
import { MORE_TIME_WORDS } from "@/lib/extend/words";
import { moreTimeFor, NOT_ASKED_IN_APP, refusalForApp } from "./more-time";

/** Stands for the sentence the address hands in for a customer who cannot start a new card payment (src/lib/disputes/paying.ts, which needs a database to be read). */
const STOPPED_IN_APP = "You cannot start anything new that costs money on Connect right now.";

const endsAt = "2026-01-01T10:00:00.000Z";
/** Where a call stands with `left` seconds to go and nothing about more time, unless a test says otherwise. */
const standing = (left: number, more: Partial<Parameters<typeof moreTimeFor>[0]["live"]> = {}) => ({ endsAt, serverNow: new Date(Date.parse(endsAt) - left * 1000).toISOString(), extension: null, lastExtension: null, addTime: null, ...more });
const asCustomer = (live: ReturnType<typeof standing>, more: { membershipsOff?: boolean; stopped?: string | null } = {}) => moreTimeFor({ role: "customer", other: "Maya", live, membershipsOff: more.membershipsOff ?? false, stopped: more.stopped ?? null });
const asHost = (live: ReturnType<typeof standing>) => moreTimeFor({ role: "host", other: "Sam", live, membershipsOff: false, stopped: null });

const paid = { fits: 60, pricePer15Cents: 2000 };
/** A call booked with a membership whose month covers 10 more minutes. */
const member = { fits: 60, pricePer15Cents: 2000, membershipCovers: 10 };

describe("more time, as the phone app is told it: the customer", () => {
  it("has nothing to show when nothing can be asked and nothing was", () => {
    expect(asCustomer(standing(300))).toBeNull();
  });
  it("is offered the choices that fit, each with its price, in the website's words", () => {
    const shown = asCustomer(standing(80, { addTime: paid }));
    expect(shown?.ask?.title).toBe("Add time:");
    expect(shown?.ask?.choices).toEqual([
      { minutes: 5, label: "+5 min $6.67", busy: "Checking your card…", shown: null },
      { minutes: 10, label: "+10 min $13.33", busy: "Checking your card…", shown: null },
      { minutes: 15, label: "+15 min $20.00", busy: "Checking your card…", shown: null },
    ]);
    expect(shown?.ask?.small).toBe(MORE_TIME_WORDS.small(paid));
    expect(shown?.words).toBeNull();
    expect(shown?.answer).toBeNull();
  });
  it("is asked nothing about money on a free call", () => {
    const shown = asCustomer(standing(80, { addTime: { fits: 7, pricePer15Cents: 0 } }));
    expect(shown?.ask?.choices).toEqual([{ minutes: 5, label: "+5 min", busy: "Asking…", shown: null }]);
    expect(shown?.ask?.small).toBe("You can add up to 7 more minutes. The host is asked right away.");
  });
  it("is told when nothing fits, with no choice to press", () => {
    expect(asCustomer(standing(80, { addTime: { fits: 3, pricePer15Cents: 2000 } }))?.ask).toEqual({ title: "Add time:", choices: [], small: MORE_TIME_WORDS.noRoom });
  });
  it("on a member's call, is told for each choice how it is paid, and what goes back with the press", () => {
    const shown = asCustomer(standing(80, { addTime: member }));
    expect(shown?.ask?.choices).toEqual([
      { minutes: 5, label: "+5 min · from your membership", busy: "Asking…", shown: { paidFrom: "membership" } },
      { minutes: 10, label: "+10 min · from your membership", busy: "Asking…", shown: { paidFrom: "membership" } },
      { minutes: 15, label: "+15 min · $20.00 by card", busy: "Checking your card…", shown: { paidFrom: "card", priceCents: 2000 } },
    ]);
    expect(shown?.ask?.small).toBe(MORE_TIME_WORDS.small(member));
  });
  it("with memberships off for the apps, is offered a member's call only by card, and only where the server itself puts it on the card", () => {
    const shown = asCustomer(standing(80, { addTime: member }), { membershipsOff: true });
    expect(shown?.ask?.choices).toEqual([{ minutes: 15, label: "+15 min · $20.00 by card", busy: "Checking your card…", shown: { paidFrom: "card", priceCents: 2000 } }]);
    expect(shown?.ask?.small).toBe(MORE_TIME_WORDS.byCard);
    expect(JSON.stringify(shown)).not.toMatch(/membership/i);
    // The month covers every choice: nothing is offered, and nothing is said.
    expect(asCustomer(standing(80, { addTime: { ...member, membershipCovers: 30 } }), { membershipsOff: true })).toBeNull();
    // A call that was not booked with a membership is as it always is.
    expect(asCustomer(standing(80, { addTime: paid }), { membershipsOff: true })?.ask?.choices).toHaveLength(3);
  });
  it("who cannot start a new card payment is offered none by card: the server's sentence stands there, with no button", () => {
    expect(asCustomer(standing(80, { addTime: paid }), { stopped: STOPPED_IN_APP })?.ask).toEqual({ title: "Add time:", choices: [], small: STOPPED_IN_APP });
    // Time from a membership's month is no new payment: it stays.
    const shown = asCustomer(standing(80, { addTime: member }), { stopped: STOPPED_IN_APP });
    expect(shown?.ask?.choices.map((choice) => choice.minutes)).toEqual([5, 10]);
    expect(shown?.ask?.choices.every((choice) => choice.shown?.paidFrom === "membership")).toBe(true);
    expect(shown?.ask?.small).toBe(STOPPED_IN_APP);
    // A free call asks for no money, so nothing is stopped.
    expect(asCustomer(standing(80, { addTime: { fits: 60, pricePer15Cents: 0 } }), { stopped: STOPPED_IN_APP })?.ask?.choices).toHaveLength(3);
  });
  it("reads where a request stands, and is offered nothing more while it waits", () => {
    expect(asCustomer(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: false }, addTime: paid }))).toEqual({ words: "Checking your card…", ask: null, answer: null });
    expect(asCustomer(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: true }, addTime: paid }))).toEqual({ words: "Asked for 10 more minutes. Waiting for Maya.", ask: null, answer: null });
  });
  it("reads what became of the last request, and can ask again", () => {
    const shown = asCustomer(standing(60, { lastExtension: { id: "r", minutes: 10, status: "declined" }, addTime: paid }));
    expect(shown?.words).toBe("Maya cannot add time now. The call ends as booked.");
    expect(shown?.ask?.choices).toHaveLength(3);
    expect(asCustomer(standing(10, { lastExtension: { id: "r", minutes: 10, status: "failed" } }))).toEqual({ words: "The time could not be added. The call ends as booked.", ask: null, answer: null });
    // An accepted one has moved the call's end: the clock shows it, and nothing is said here.
    expect(asCustomer(standing(60, { lastExtension: { id: "r", minutes: 10, status: "accepted" } }))).toBeNull();
  });
});

describe("more time, as the phone app is told it: the host", () => {
  it("is not asked while the money is still being held", () => {
    expect(asHost(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: false } }))).toBeNull();
  });
  it("is asked once the money is ready, with both buttons", () => {
    expect(asHost(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: true } }))).toEqual({ words: null, ask: null, answer: { id: "r", words: "Sam asks for 10 more minutes ($13.33 more).", accept: "Accept", decline: "Decline" } });
  });
  it("can only decline once it is too late to accept", () => {
    expect(asHost(standing(5, { extension: { id: "r", minutes: 10, priceCents: 0, ready: true } }))?.answer).toEqual({ id: "r", words: "Sam asks for 10 more minutes.", accept: null, decline: "Decline" });
  });
  it("is told nothing about the customer's choices or an earlier request", () => {
    expect(asHost(standing(60, { lastExtension: { id: "r", minutes: 10, status: "declined" }, addTime: paid }))).toBeNull();
  });
});

describe("a refusal of a press, as the phone app is told it", () => {
  const noCard = "Time cannot be added to this call by card, because your membership has no saved card any more. The call ends as booked.";
  const bank = "Your card could not be used for the extra time.";
  it("is the server's own sentence", () => {
    expect(refusalForApp(noCard, false)).toBe(noCard);
    expect(refusalForApp(bank, true)).toBe(bank);
  });
  it("names no membership while memberships are off for the apps", () => {
    expect(refusalForApp(noCard, true)).toBe(NOT_ASKED_IN_APP);
    expect(refusalForApp("Your membership time no longer covers this. It would be paid by card: $6.67.", true)).toBe(NOT_ASKED_IN_APP);
    expect(NOT_ASKED_IN_APP).not.toMatch(/membership/i);
  });
});
