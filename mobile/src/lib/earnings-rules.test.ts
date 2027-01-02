import type { AppEarnings } from "../../../src/lib/app-door/types";
import { homeCollectOf, isEarnings, saidAfterPress, waitingFoldLabel, waitingFolds } from "./earnings-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const NOT_KNOWN = 'We could not confirm what happened. Look at the time of "My last collection" below.';
type Box = NonNullable<AppEarnings["box"]>;
const box = (over: Partial<Box> = {}): Box => ({
  rules: ["The money for a call is ready 24 hours after it ends, or later if the guest has not paid yet or until you have answered a refund request."],
  ready: [{ bold: "Ready to collect: $29.36" }, " (from 2 calls and other earnings)"],
  why: null,
  collect: { id: "0b7e1d0e-6f6f-4b0e-9d2c-3a1f5c7e9a11", words: "$29.36, less the $0.25 payout fee: $29.11 will be sent to your Stripe payout account. Stripe then pays your bank.", button: "Collect earnings", no: "Not now", notKnown: NOT_KNOWN },
  waiting: {
    words: [{ bold: "Not ready yet: $31.16" }],
    lines: [
      { words: ["Call on ", { time: "2026-11-29T18:00:00.000Z" }, ", $12.38: ", "ready on ", { time: "2026-12-01T18:30:00.000Z" }], callId: "call-1", dispute: null },
      { words: ["Other earnings, $18.78: not ready yet"], callId: null, dispute: null },
    ],
  },
  last: [{ bold: "Your last collection, on " }, { time: "2026-11-20T10:00:00.000Z" }, ": $29.11 sent to your Stripe payout account, after the $0.25 payout fee."],
  owed: null,
  disputes: null,
  after: "After we send it, Stripe pays your bank on its own schedule.",
  ...over,
});
/** Her bank disputes, as the short list, and the way from a held-back line to one of them. */
const DISPUTES = { title: "Bank disputes", entries: [{ id: "du_1TomsDispute", about: "Tom's bank has opened a dispute over the payment for your call with Tom on Thursday, December 3 at 2:00 PM EST.", amount: "$40.00", where: "The bank is waiting for an answer." }] };
const HELD = { words: ["Call on ", { time: "2026-11-29T18:00:00.000Z" }, ", $12.38: ", "the guest's bank is disputing this charge"], callId: "call-1", dispute: { id: "du_1TomsDispute", read: "Read about this dispute" } };
/** Money she owes back, as the list under her last collection. */
const OWED = { title: "Money I owe back, or that was taken back", entries: [{ id: "0b7e1d0e-6f6f-4b0e-9d2c-3a1f5c7e9a12", words: ["$12.38 is being taken back now."], read: "Read about this" }] };
const earnings = (over: Partial<AppEarnings> = {}): AppEarnings => ({ title: "Earnings", lastKnown: null, none: null, toPayouts: null, box: box(), statement: "Your yearly statement is on the website.", ...over });

describe("a host's earnings in the app", () => {
  it("a whole answer is taken: with the box, and with the sentence for no box", () => {
    expect(isEarnings(earnings())).toBe(true);
    expect(isEarnings(earnings({ box: box({ rules: [], why: ["You can collect again from ", { time: "2026-12-01T10:00:00.000Z" }, "."], collect: null, waiting: null, last: null, owed: OWED }) }))).toBe(true);
    expect(isEarnings(earnings({ box: null, none: "To host paid calls, set up a payout account.", toPayouts: "My payout account", statement: null }))).toBe(true);
    expect(isEarnings(earnings({ lastKnown: "We could not check your payout account with Stripe just now." }))).toBe(true);
  });

  it("an answer that is not whole is treated as not reached", () => {
    for (const broken of [null, [], "x", {}, { ...earnings(), title: 3 }, { ...earnings(), statement: undefined }, { ...earnings(), lastKnown: 0 }, { ...earnings(), toPayouts: true }]) expect(isEarnings(broken)).toBe(false);
    // Neither a box nor a sentence, an empty sentence, or both at once.
    expect(isEarnings(earnings({ box: null, none: null }))).toBe(false);
    expect(isEarnings(earnings({ box: null, none: "" }))).toBe(false);
    expect(isEarnings(earnings({ none: "No box." }))).toBe(false);
    expect(isEarnings({ ...earnings(), box: "box" })).toBe(false);
    for (const part of [
      { rules: "one" },
      { ready: [] },
      { ready: [{ time: "not a moment" }] },
      { ready: [{ bold: 3 }] },
      { why: "soon" },
      { last: [{}] },
      { owed: "one entry" },
      { owed: { ...OWED, entries: [] } },
      { owed: { ...OWED, entries: [{ id: "call-1", words: ["$12.38 is being taken back now."], read: "Read about this" }] } },
      { after: null },
      { waiting: { words: [], lines: [{ words: ["x"] }] } },
      { waiting: { words: [], lines: [{ words: ["x"], callId: 5, dispute: null }] } },
      { waiting: { words: [], lines: [{ words: ["x"], callId: null }] } },
      { waiting: { words: [], lines: [{ ...HELD, dispute: { id: "../x", read: "Read about this dispute" } }] } },
      { waiting: { words: [], lines: [{ ...HELD, dispute: { id: "du_1TomsDispute" } }] } },
      { disputes: "one entry" },
      { disputes: { ...DISPUTES, entries: [] } },
      { disputes: { ...DISPUTES, title: "" } },
      { disputes: { ...DISPUTES, entries: [{ ...DISPUTES.entries[0], id: "du 1" }] } },
      { disputes: { ...DISPUTES, entries: [{ ...DISPUTES.entries[0], where: "" }] } },
      { waiting: { words: "x", lines: [] } },
      { waiting: { words: [] } },
    ]) expect(isEarnings({ ...earnings(), box: { ...box(), ...part } })).toBe(false);
  });

  it("her bank disputes: the short list, and a held-back line with the way to its dispute", () => {
    expect(isEarnings(earnings({ box: box({ disputes: DISPUTES, waiting: { words: [{ bold: "Not ready yet: $12.38" }], lines: [HELD] } }) }))).toBe(true);
  });

  it("a button is only taken with its number, its sentence, both answers' words and the sentence for no answer", () => {
    const whole = box().collect!;
    for (const missing of ["id", "words", "button", "no", "notKnown"] as const) {
      const { [missing]: left, ...rest } = whole;
      expect(typeof left).toBe("string");
      expect(isEarnings({ ...earnings(), box: { ...box(), collect: rest } })).toBe(false);
    }
    for (const empty of ["id", "words", "notKnown"] as const) expect(isEarnings(earnings({ box: box({ collect: { ...whole, [empty]: "" } }) }))).toBe(false);
  });

  it("after a press: the server's sentence when it answered, and \"not known\" when nothing readable came back", () => {
    expect(saidAfterPress({ ok: true, data: { said: "Your collection was accepted. What was sent is shown below." } }, NOT_KNOWN)).toBe("Your collection was accepted. What was sent is shown below.");
    expect(saidAfterPress({ ok: false, code: "not_valid", message: "Nothing is ready to collect right now. Nothing was sent and no payout fee was taken." }, NOT_KNOWN)).toBe("Nothing is ready to collect right now. Nothing was sent and no payout fee was taken.");
    // No answer, or one that says nothing: the press may have been taken. Never "collected", never "try again".
    expect(saidAfterPress({ ok: false, code: "unreachable", message: `We could not reach ${APP_NAME}. Please try again.` }, NOT_KNOWN)).toBe(NOT_KNOWN);
    expect(saidAfterPress({ ok: true, data: {} }, NOT_KNOWN)).toBe(NOT_KNOWN);
    expect(saidAfterPress({ ok: true, data: { said: "" } }, NOT_KNOWN)).toBe(NOT_KNOWN);
    expect(saidAfterPress({ ok: true, data: { said: 7 } }, NOT_KNOWN)).toBe(NOT_KNOWN);
  });
});

describe("a long list of what is not ready yet", () => {
  // The button's two names come from the server, in her language (plans/171, piece 3i): its English is held in the server's own tests.
  const FOLD = { show: "Show all 30 lines", hide: "Hide the list" };

  it("is shown at once up to six lines, and folded behind one button from seven", () => {
    expect([0, 1, 6].map((lines) => waitingFolds(lines, FOLD))).toEqual([false, false, false]);
    expect([7, 30].map((lines) => waitingFolds(lines, FOLD))).toEqual([true, true]);
    // A server from before sends no names for the button: the list stands open, however long.
    expect([6, 7, 30].map((lines) => waitingFolds(lines, undefined))).toEqual([false, false, false]);
  });

  it("the button says how many lines it opens, and then that it hides them", () => {
    expect(waitingFoldLabel(false, FOLD)).toBe("Show all 30 lines");
    expect(waitingFoldLabel(true, FOLD)).toBe("Hide the list");
  });

  it("the question asked once more, its \"yes\" and the button's names are taken when they are whole, and an answer without them is whole too", () => {
    const whole = box();
    expect(isEarnings(earnings({ box: box({ collect: { ...whole.collect!, sure: "Are you sure?", yes: "Yes: Collect earnings" }, waiting: { ...whole.waiting!, fold: FOLD } }) }))).toBe(true);
    expect(isEarnings(earnings())).toBe(true);
    expect(isEarnings({ ...earnings(), box: { ...whole, collect: { ...whole.collect!, sure: 3 } } })).toBe(false);
    expect(isEarnings({ ...earnings(), box: { ...whole, collect: { ...whole.collect!, yes: null } } })).toBe(false);
    for (const fold of [null, "Show", {}, { show: "Show all 30 lines" }, { show: "", hide: "Hide the list" }, { show: "Show all 30 lines", hide: 1 }]) expect(isEarnings({ ...earnings(), box: { ...whole, waiting: { ...whole.waiting!, fold } } })).toBe(false);
  });
});

describe("the box on a host's home screen (plans/186)", () => {
  const FROM = { stressed: "Ready to collect: $29.36", before: " (from ", things: "2 calls and other earnings", after: ")" };
  const LINES = [
    { what: ["Call on Sunday, November 29 at 1:00 PM EST"], share: "$12.38", callId: "call-1" },
    { what: ["Other earnings"], share: "$16.98", callId: null },
  ];

  it("an answer with the cut sentence and the lines is whole; a broken one is treated as not reached", () => {
    expect(isEarnings(earnings({ box: box({ readyFrom: FROM, readyLines: LINES }) }))).toBe(true);
    // (A server from before sends neither.)
    expect(isEarnings(earnings())).toBe(true);
    expect(isEarnings(earnings({ box: box({ readyFrom: { ...FROM, stressed: "" } }) }))).toBe(false);
    expect(isEarnings(earnings({ box: box({ readyFrom: { stressed: "Ready to collect: $29.36" } as never }) }))).toBe(false);
    expect(isEarnings(earnings({ box: box({ readyLines: [{ ...LINES[0], share: "" }] }) }))).toBe(false);
    expect(isEarnings(earnings({ box: box({ readyLines: [{ ...LINES[0], what: [] }] }) }))).toBe(false);
    expect(isEarnings(earnings({ box: box({ readyLines: "none" as never }) }))).toBe(false);
  });

  it("there is a box only while a press would be taken, and only from a server that sends the cut sentence", () => {
    const whole = earnings({ box: box({ readyFrom: FROM, readyLines: LINES }) });
    expect(homeCollectOf(whole)).toEqual({ from: FROM, collect: whole.box!.collect, amount: null });
    // The ready amount by itself, for the green: taken as sent, and refused when it is not a text with something in it.
    const green = earnings({ box: box({ readyFrom: FROM, readyLines: LINES, readyAmount: "$29.36" }) });
    expect(isEarnings(green)).toBe(true);
    expect(homeCollectOf(green)?.amount).toBe("$29.36");
    expect(isEarnings(earnings({ box: box({ readyAmount: "" }) }))).toBe(false);
    expect(isEarnings(earnings({ box: box({ readyAmount: 2936 as never }) }))).toBe(false);
    expect(homeCollectOf(earnings({ box: box({ readyFrom: FROM, collect: null }) }))).toBeNull();
    expect(homeCollectOf(earnings())).toBeNull();
    expect(homeCollectOf(earnings({ box: null, none: "To host paid calls, set up a payout account." }))).toBeNull();
    expect(homeCollectOf(null)).toBeNull();
  });
});
