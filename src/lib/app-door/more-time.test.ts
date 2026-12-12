import { describe, expect, it } from "vitest";
import { MORE_TIME_WORDS } from "@/lib/extend/words";
import { moreTimeFor, NOT_ASKED_IN_APP, refusalForApp } from "./more-time";
import { APP_NAME } from "../home/app-name";

/** Stands for the sentence the address hands in for a customer who cannot start a new card payment (src/lib/disputes/paying.ts, which needs a database to be read). */
const STOPPED_IN_APP = `You cannot start anything new that costs money on ${APP_NAME} right now.`;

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
    expect(asCustomer(standing(80, { addTime: { fits: 3, pricePer15Cents: 2000 } }))?.ask).toEqual({ title: "Add time:", choices: [], small: MORE_TIME_WORDS.noRoom, other: null });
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
    // The month covers everything that fits: nothing is offered, and nothing is said.
    expect(asCustomer(standing(80, { addTime: { ...member, membershipCovers: 60 } }), { membershipsOff: true })).toBeNull();
    expect(asCustomer(standing(80, { addTime: { ...member, fits: 20, membershipCovers: 30 } }), { membershipsOff: true })).toBeNull();
    // A call that was not booked with a membership is as it always is.
    expect(asCustomer(standing(80, { addTime: paid }), { membershipsOff: true })?.ask?.choices).toHaveLength(3);
  });
  it("who cannot start a new card payment is offered none by card: the server's sentence stands there, with no button", () => {
    expect(asCustomer(standing(80, { addTime: paid }), { stopped: STOPPED_IN_APP })?.ask).toEqual({ title: "Add time:", choices: [], small: STOPPED_IN_APP, other: null });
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

describe("more time, as the phone app is told it: a number the customer types (\"Other\")", () => {
  it("at $1 per 15 minutes is not offered 5 minutes: 33 cents is less than a card can be charged", () => {
    const ask = asCustomer(standing(80, { addTime: { fits: 60, pricePer15Cents: 100 } }))?.ask;
    expect(ask?.choices.map((choice) => choice.label)).toEqual(["+10 min $0.67", "+15 min $1.00"]);
    expect(ask?.other?.range).toBe("Enter a whole number of minutes from 8 to 60.");
    expect(ask?.other?.choices[0]).toEqual({ minutes: 8, label: "+8 min $0.53", busy: "Checking your card…", shown: null });
  });
  const otherOf = (addTime: { fits: number; pricePer15Cents: number; membershipCovers?: number }, more: { membershipsOff?: boolean; stopped?: string | null } = {}) => asCustomer(standing(80, { addTime }), more)?.ask?.other ?? null;
  const minutesOf = (other: ReturnType<typeof otherOf>) => other?.choices.map((choice) => choice.minutes);
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

  it("is sent every whole number from the least to what fits, each written exactly as a quick choice is", () => {
    const shown = asCustomer(standing(80, { addTime: { ...paid, fits: 40 } }));
    const other = shown?.ask?.other;
    expect(other?.label).toBe("Other");
    expect(other?.fieldLabel).toBe("Minutes to add");
    expect(other?.ask).toBe("Ask");
    expect(other?.range).toBe("Enter a whole number of minutes from 5 to 40.");
    expect(minutesOf(other ?? null)).toEqual(run(5, 40));
    expect(other?.choices.find((choice) => choice.minutes === 7)).toEqual({ minutes: 7, label: "+7 min $9.33", busy: "Checking your card…", shown: null });
    // A quick choice's number says there what its button says.
    for (const quick of shown?.ask?.choices ?? []) expect(other?.choices.find((choice) => choice.minutes === quick.minutes)).toEqual(quick);
    // An hour, the most one request may ask for, when that much fits.
    expect(minutesOf(otherOf(paid))).toEqual(run(5, 60));
  });
  it("on a free call asks about no money", () => {
    const other = otherOf({ fits: 7, pricePer15Cents: 0 });
    expect(other?.choices).toEqual([5, 6, 7].map((minutes) => ({ minutes, label: `+${minutes} min`, busy: "Asking…", shown: null })));
    expect(other?.range).toBe("Enter a whole number of minutes from 5 to 7.");
  });
  it("names the one number when only one can be asked for", () => {
    const other = otherOf({ fits: 5, pricePer15Cents: 2000 });
    expect(minutesOf(other)).toEqual([5]);
    expect(other?.range).toBe("The only number of minutes you can enter is 5.");
  });
  it("is not there when there is no room at all", () => {
    expect(asCustomer(standing(80, { addTime: { fits: 3, pricePer15Cents: 2000 } }))?.ask?.other).toBeNull();
  });
  it("on a member's call: what the month covers is from the month, a longer number by card with its price", () => {
    const other = otherOf({ ...member, fits: 20 });
    expect(minutesOf(other)).toEqual(run(5, 20));
    expect(other?.choices.filter((choice) => choice.minutes <= 10).every((choice) => choice.shown?.paidFrom === "membership" && choice.busy === "Asking…")).toBe(true);
    expect(other?.choices.find((choice) => choice.minutes === 10)).toEqual({ minutes: 10, label: "+10 min · from your membership", busy: "Asking…", shown: { paidFrom: "membership" } });
    expect(other?.choices.find((choice) => choice.minutes === 11)).toEqual({ minutes: 11, label: "+11 min · $14.67 by card", busy: "Checking your card…", shown: { paidFrom: "card", priceCents: 1467 } });
    expect(other?.choices.filter((choice) => choice.minutes > 10).every((choice) => choice.shown?.paidFrom === "card" && choice.busy === "Checking your card…")).toBe(true);
    expect(other?.range).toBe("Enter a whole number of minutes from 5 to 20.");
  });
  it("with memberships off for the apps: only the numbers the server itself puts on the card, and a sentence that names that run and no membership", () => {
    const shown = asCustomer(standing(80, { addTime: { ...member, fits: 40 } }), { membershipsOff: true });
    const other = shown?.ask?.other ?? null;
    expect(minutesOf(other)).toEqual(run(11, 40));
    expect(other?.choices.every((choice) => choice.shown?.paidFrom === "card")).toBe(true);
    expect(other?.range).toBe("Enter a whole number of minutes from 11 to 40.");
    expect(JSON.stringify(shown)).not.toMatch(/membership/i);
    // The month covers every quick choice but not everything that fits: no quick choice, and the longer numbers can be typed.
    const longer = asCustomer(standing(80, { addTime: { ...member, membershipCovers: 30 } }), { membershipsOff: true });
    expect(longer?.ask?.choices).toEqual([]);
    expect(minutesOf(longer?.ask?.other ?? null)).toEqual(run(31, 60));
    expect(longer?.ask?.small).toBe(MORE_TIME_WORDS.byCard);
    expect(JSON.stringify(longer)).not.toMatch(/membership/i);
    // A call that was not booked with a membership is as it always is.
    expect(minutesOf(otherOf(paid, { membershipsOff: true }))).toEqual(run(5, 60));
  });
  it("for a customer who cannot start a new card payment: nothing by card", () => {
    expect(otherOf(paid, { stopped: STOPPED_IN_APP })).toBeNull();
    // Time from a membership's month is no new payment: those numbers stay, and only those.
    const other = otherOf(member, { stopped: STOPPED_IN_APP });
    expect(minutesOf(other)).toEqual(run(5, 10));
    expect(other?.choices.every((choice) => choice.shown?.paidFrom === "membership")).toBe(true);
    expect(other?.range).toBe("Enter a whole number of minutes from 5 to 10.");
    // A month that covers every quick choice but not everything that fits: the longer numbers are left out, and the
    // line under the choices says why, not that "a longer request is paid by card".
    const covered = asCustomer(standing(80, { addTime: { fits: 60, pricePer15Cents: 2000, membershipCovers: 30 } }), { stopped: STOPPED_IN_APP })?.ask;
    expect(covered?.choices.map((choice) => choice.minutes)).toEqual([5, 10, 15]);
    expect(minutesOf(covered?.other ?? null)).toEqual(run(5, 30));
    expect(covered?.small).toBe(STOPPED_IN_APP);
    // A month that covers everything that fits leaves nothing out: its own sentence stays.
    expect(asCustomer(standing(80, { addTime: { fits: 20, pricePer15Cents: 2000, membershipCovers: 30 } }), { stopped: STOPPED_IN_APP })?.ask?.small).not.toBe(STOPPED_IN_APP);
    // Both at once leave nothing: not from the month (off for the apps), not by card.
    expect(otherOf(member, { stopped: STOPPED_IN_APP, membershipsOff: true })).toBeNull();
    // A free call asks for no money, so nothing is stopped.
    expect(minutesOf(otherOf({ fits: 60, pricePer15Cents: 0 }, { stopped: STOPPED_IN_APP }))).toEqual(run(5, 60));
  });
  it("is not sent while a request waits, and not to the host", () => {
    expect(asCustomer(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: true }, addTime: paid }))?.ask).toBeNull();
    expect(asHost(standing(60, { addTime: paid }))).toBeNull();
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
