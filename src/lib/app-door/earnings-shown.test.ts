import { describe, expect, it } from "vitest";
import type { Earning } from "@/lib/payments/collect";
import { Refusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { EARNINGS_REFUSALS } from "@/lib/payments/collect-refusals";
import { EARNINGS_BOX_WORDS, EARNINGS_TERMS, type EarningsBoxWords, type EarningsTerms } from "@/lib/payments/earnings-box-words";
import { earningsLines } from "@/lib/payments/earnings-lines";
import { COLLECT_REFUSALS } from "@/lib/payments/earnings-words";
import { FEE_TERMS } from "@/lib/payments/fee-terms";
import { LIST_WORDS } from "@/lib/home/list-words";
import { disputedShown, kindOfShare, NAMED_KINDS, readyShown, refusalForApp, sharesShown, totalsOf, type DisputeOfShare } from "./earnings-shown";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const at = (iso: string) => new Date(iso);
let made = 0;

/** A share as the website's own reading hands it over, whole records and all. Only what a test names differs from an ordinary call's share that is ready. */
function share(over: { kind?: string; currency?: string; cents?: number; heldBack?: Earning["heldBack"]; callId?: string | null; added?: boolean; dueAt?: string | null; monthEndsAt?: string | null; project?: string | null; tip?: Earning["tip"] } = {}): Earning {
  const kind = over.kind ?? "card";
  const id = `payment-${++made}`;
  const callId = over.callId === undefined ? (kind === "card" || kind === "member_call" ? `call-${made}` : null) : over.callId;
  return {
    payment: { id, kind, extensionId: over.added ? `extension-${made}` : null, transferDueAt: over.dueAt === undefined ? at("2026-12-02T15:00:00.000Z") : over.dueAt ? at(over.dueAt) : null, chargedAt: at("2026-11-25T09:30:00.000Z"), stripeChargeId: `ch_${made}`, contributionPaymentId: kind === "contribution" ? `cp-${made}` : null, currency: over.currency ?? "usd" },
    call: callId ? { id: callId, startsAt: at("2026-11-29T18:00:00.000Z") } : null,
    month: kind === "member_expired" ? { id: `month-${made}`, endsAt: over.monthEndsAt === null ? null : at(over.monthEndsAt ?? "2026-11-30T00:00:00.000Z") } : null,
    project: over.project ?? null,
    tip: over.tip ?? null,
    hostId: "maya",
    shareCents: over.cents ?? 1238,
    heldBack: over.heldBack ?? null,
    addedTime: Boolean(over.added),
    own: null,
  } as unknown as Earning;
}
const none = new Map<string, DisputeOfShare>();
// The writer of a moment is the caller's (for the host's account, plans/58-one-time-zone-on-a-screen.md): here it only marks what it was handed.
const when = (moment: Date) => `<${moment.toISOString()}>`;
const text = (value: unknown) => JSON.stringify(value);

describe("the two totals of a host's unsent shares", () => {
  it("everything ready and everything not ready yet, each share by its amount alone, a tip counted in like a call", () => {
    const earnings = [share({ cents: 1238 }), share({ kind: "contribution", cents: 500, tip: { callId: "call-9", callStartsAt: null } }), share({ cents: 1558, heldBack: "not_yet" }), share({ kind: "contribution", cents: 1558, heldBack: "founder" })];
    expect(totalsOf(earnings)).toEqual({ ready: [{ currency: "usd", cents: 1738 }], waiting: [{ currency: "usd", cents: 3116 }] });
    expect(totalsOf([])).toEqual({ ready: [], waiting: [] });
    // The earnings screen writes its totals from the shares themselves (`sharesText`): no total in cents is handed on with them.
    expect(Object.keys(sharesShown(earnings, none, money, when))).toEqual(["from", "lines"]);
  });

  it("a host with shares in two moneys has a sum in each, never one across the two, the money of her price today first (plans/182, part 12)", () => {
    // Tom moved: his price was in Australian dollars and is in US dollars now.
    const earnings = [
      share({ currency: "aud", cents: 7000 }),
      share({ cents: 1238 }),
      share({ currency: "aud", cents: 5000 }),
      share({ cents: 1558, heldBack: "not_yet" }),
      share({ kind: "contribution", currency: "aud", cents: 678, heldBack: "founder" }),
    ];
    expect(totalsOf(earnings, "usd")).toEqual({ ready: [{ currency: "usd", cents: 1238 }, { currency: "aud", cents: 12000 }], waiting: [{ currency: "usd", cents: 1558 }, { currency: "aud", cents: 678 }] });
    expect(totalsOf(earnings, "aud").ready).toEqual([{ currency: "aud", cents: 12000 }, { currency: "usd", cents: 1238 }]);
    // One money on one side only: the other side holds nothing of it.
    expect(totalsOf([share({ currency: "aud", cents: 7000 }), share({ cents: 1558, heldBack: "not_yet" })], "usd")).toEqual({ ready: [{ currency: "aud", cents: 7000 }], waiting: [{ currency: "usd", cents: 1558 }] });
    // A money whose shares come to nothing is left out.
    expect(totalsOf([share({ currency: "aud", cents: 0 }), share({ cents: 500 })])).toEqual({ ready: [{ currency: "usd", cents: 500 }], waiting: [] });
  });
});

describe("what of a host's earnings the app is shown", () => {
  it("a share is sorted by the kind of its payment, and by nothing else", () => {
    expect([kindOfShare("card"), kindOfShare("member_call"), kindOfShare("member_expired"), kindOfShare("member_month")]).toEqual(["call", "call", "expired", "month"]);
    // Everything else is "other", a kind this code does not know and a name every object has included.
    for (const kind of ["contribution", "something_new", "", "toString", "constructor", "__proto__"]) expect(kindOfShare(kind), kind).toBe("other");
    expect(NAMED_KINDS).toEqual(["card", "member_call", "member_expired", "member_month"]);
  });

  it("Maya: two calls and a tip ready, yesterday's call and a contribution waiting; true totals, and nothing about the tip or the project", () => {
    const earnings = [
      share({ cents: 1238 }),
      share({ cents: 1238 }),
      share({ kind: "contribution", cents: 460, tip: { callId: "the-call-the-tip-was-for", callStartsAt: at("2026-11-20T10:00:00.000Z") } }),
      share({ cents: 1238, heldBack: "not_yet", callId: "yesterdays-call", dueAt: "2026-12-01T18:30:00.000Z" }),
      share({ kind: "contribution", cents: 1878, heldBack: "not_yet", project: "Maya's Garden Diary", dueAt: "2026-12-06T09:30:00.000Z" }),
    ];
    const shown = sharesShown(earnings, none, money, when);
    expect(totalsOf(earnings)).toEqual({ ready: [{ currency: "usd", cents: 2936 }], waiting: [{ currency: "usd", cents: 3116 }] });
    expect(shown.from).toEqual(["2 calls", "other earnings"]);
    expect(shown.lines).toEqual([
      { words: ["Call on ", "<2026-11-29T18:00:00.000Z>", ", $12.38: ", "ready on ", "<2026-12-01T18:30:00.000Z>"], callId: "yesterdays-call", dispute: null },
      { words: ["Other earnings, $18.78: not ready yet"], callId: null, dispute: null },
    ]);
    const all = text(shown);
    // Not the project's name, not the call the tip was for, not the day a share is ready or was taken, not a payment's number.
    for (const hidden of ["Garden", "the-call-the-tip-was-for", "2026-11-20", "2026-12-06", "2026-11-25", "payment-", "cp-", "ch_"]) expect(all, hidden).not.toContain(hidden);
    expect(all.toLowerCase()).not.toMatch(/project|contribut|diary|\btips?\b/);
  });

  it("other earnings that wait are one line with one amount and always the same words, last in the list, whatever holds each of them", () => {
    const earnings = [
      share({ kind: "contribution", cents: 500, heldBack: "founder" }),
      share({ kind: "member_expired", cents: 5676, heldBack: "not_yet", dueAt: "2026-12-01T00:00:00.000Z" }),
      share({ kind: "contribution", cents: 300, heldBack: "dispute" }),
      share({ kind: "something_new", cents: 200, heldBack: "refund" }),
      share({ cents: 1238, heldBack: "request", callId: "c1" }),
      share({ kind: "contribution", cents: 100, heldBack: "being_sent" }),
    ];
    const shown = sharesShown(earnings, none, money, when);
    expect(shown.lines.map((line) => line.callId)).toEqual([null, "c1", null]);
    expect(shown.lines.at(-1)).toEqual({ words: ["Other earnings, $11.00: not ready yet"], callId: null, dispute: null });
    expect(totalsOf(earnings)).toEqual({ ready: [], waiting: [{ currency: "usd", cents: 500 + 5676 + 300 + 200 + 1238 + 100 }] });
    expect(shown.from).toEqual([]);
    // No dispute's record is read for a share that has no line of its own.
    expect(disputedShown(earnings)).toEqual([]);
  });

  it("the caption counts calls, not payments, and names the two groups without a count", () => {
    const twice = [share({ callId: "long-call" }), share({ callId: "long-call", added: true, cents: 523 }), share({ kind: "member_call", callId: "member-call" })];
    expect(sharesShown(twice, none, money, when).from).toEqual(["2 calls"]);
    expect(sharesShown([share({ callId: "one" }), share({ callId: "one", added: true })], none, money, when).from).toEqual(["1 call"]);
    const mixed = [share(), share({ kind: "member_expired" }), share({ kind: "member_expired" }), share({ kind: "contribution" }), share({ kind: "contribution" }), share({ kind: "contribution" })];
    expect(sharesShown(mixed, none, money, when).from).toEqual(["1 call", "expired member time", "other earnings"]);
    expect(sharesShown([share({ kind: "contribution", cents: 500 })], none, money, when)).toEqual({ from: ["other earnings"], lines: [] });
    expect(sharesShown([], none, money, when)).toEqual({ from: [], lines: [] });
  });

  it("a call's line and a month's line, with each reason in the website's words", () => {
    const line = (one: Earning, disputes = none) => sharesShown([one], disputes, money, when).lines[0].words;
    const tail = (one: Earning, disputes = none) => line(one, disputes).slice(3);
    expect(line(share({ heldBack: "not_yet", added: true, cents: 523, dueAt: "2026-12-01T18:30:00.000Z" }))).toEqual(["Call on ", "<2026-11-29T18:00:00.000Z>", " (added time)", ", $5.23: ", "ready on ", "<2026-12-01T18:30:00.000Z>"]);
    expect(tail(share({ heldBack: "not_yet", dueAt: null }))).toEqual(["not ready yet"]);
    expect(tail(share({ heldBack: "refund" }))).toEqual(["a refund is on its way"]);
    expect(tail(share({ heldBack: "request" }))).toEqual(["waiting for your answer to a refund request"]);
    expect(tail(share({ heldBack: "answer_applying" }))).toEqual(["your answer to a refund request is being applied"]);
    expect(tail(share({ heldBack: "being_sent" }))).toEqual(["being checked with Stripe"]);
    // A payment made in the host's name (plans/78, piece 2d): Stripe's day where it is known, and the share in her own money.
    const atStripe = share({ heldBack: "at_stripe", cents: 1872 });
    (atStripe.payment as { hostAvailableAt: Date | null }).hostAvailableAt = at("2026-12-09T00:00:00.000Z");
    atStripe.own = { amount: 2831, currency: "aud" };
    expect(line(atStripe)).toEqual(["Call on ", "<2026-11-29T18:00:00.000Z>", ", $18.72 (A$28.31): ", "Stripe makes this money available on ", "<2026-12-09T00:00:00.000Z>"]);
    const notKnown = share({ heldBack: "at_stripe" });
    (notKnown.payment as { hostAvailableAt: Date | null }).hostAvailableAt = null;
    expect(tail(notKnown)).toEqual(["waiting for Stripe to make this money available"]);
    // (Connect holds back only what the app does not name; should it ever be on a call, no day is promised.)
    expect(tail(share({ heldBack: "founder" }))).toEqual(["not ready yet"]);
    expect(line(share({ kind: "member_expired", cents: 5676, heldBack: "not_yet", monthEndsAt: "2026-11-30T00:00:00.000Z", dueAt: "2026-12-01T00:00:00.000Z" }))).toEqual(["Expired member time, month to ", "<2026-11-30T00:00:00.000Z>", ", $56.76: ", "ready on ", "<2026-12-01T00:00:00.000Z>"]);
    // (Each name of a line is one whole sentence now, plans/171, piece 3i: the same words to the letter, cut at other places.)
    expect(line(share({ heldBack: "not_yet", added: true, cents: 523, dueAt: "2026-12-01T18:30:00.000Z" })).join("")).toBe("Call on <2026-11-29T18:00:00.000Z> (added time), $5.23: ready on <2026-12-01T18:30:00.000Z>");
    expect(line(share({ kind: "member_expired", cents: 5676, heldBack: "not_yet", monthEndsAt: "2026-11-30T00:00:00.000Z", dueAt: "2026-12-01T00:00:00.000Z" })).join("")).toBe("Expired member time, month to <2026-11-30T00:00:00.000Z>, $56.76: ready on <2026-12-01T00:00:00.000Z>");
    // A host who is paid in her own name: a member's whole month is one earning (plans/78, piece 5c).
    expect(line(share({ kind: "member_month", cents: 4200, heldBack: "refund" })).join("")).toBe("A member's month, $42.00: a refund is on its way");
    expect(line(share({ kind: "member_expired", cents: 5676, heldBack: "refund", monthEndsAt: null }))).toEqual(["Expired member time", ", $56.76: ", "a refund is on its way"]);
  });

  it("a disputed call or month: open or lost is read from the dispute's own record, and no page of the website is named", () => {
    const disputed = share({ heldBack: "dispute", callId: "disputed-call" });
    const month = share({ kind: "member_expired", heldBack: "dispute" });
    expect(disputedShown([disputed, month, share({ heldBack: "refund" }), share()])).toEqual([disputed.payment, month.payment]);
    const words = (disputes: Map<string, DisputeOfShare>) => sharesShown([disputed], disputes, money, when).lines[0];
    expect(words(none).words.at(-1)).toBe("the customer's bank is disputing this charge");
    expect(words(new Map([[disputed.payment.id, { lost: false }]])).words.at(-1)).toBe("the customer's bank is disputing this charge");
    expect(words(new Map([[disputed.payment.id, { lost: true }]])).words.at(-1)).toBe("the customer's bank decided for the customer on this charge");
    expect(text(words(new Map([[disputed.payment.id, { lost: true }]])))).not.toContain("/disputes");
  });

  it("Hana's held-back call keeps the way to Tom's dispute; a line without a dispute and \"Other earnings\" get none", () => {
    const LINK = { id: "du_toms", read: "Read about this dispute" };
    const toms = share({ heldBack: "dispute", callId: "toms-call" });
    const month = share({ kind: "member_expired", heldBack: "dispute" });
    const other = share({ kind: "contribution", heldBack: "dispute", cents: 500 });
    const waiting = share({ heldBack: "not_yet", callId: "another-call" });
    // The caller hands a way over only for a dispute that is hers and that the app shows: here for the call's, not for the month's.
    const disputes = new Map<string, DisputeOfShare>([
      [toms.payment.id, { lost: true, link: LINK }],
      [month.payment.id, { lost: false, link: null }],
      // Should a way ever be handed over for a share the app does not name, or for one that no dispute holds back, it is not used.
      [other.payment.id, { lost: false, link: { id: "du_hidden", read: "Read about this dispute" } }],
      [waiting.payment.id, { lost: false, link: { id: "du_not_holding", read: "Read about this dispute" } }],
    ]);
    const lines = sharesShown([toms, month, other, waiting], disputes, money, when).lines;
    expect(lines.map((line) => line.dispute)).toEqual([LINK, null, null, null]);
    expect(lines[0].callId).toBe("toms-call");
    expect(lines[0].words.at(-1)).toBe("the customer's bank decided for the customer on this charge");
    expect(lines.at(-1)).toEqual({ words: ["Other earnings, $5.00: not ready yet"], callId: null, dispute: null });
    expect(text(lines)).not.toContain("du_hidden");
    expect(text(lines)).not.toContain("du_not_holding");
    // With nothing known of the dispute there is no way either.
    expect(sharesShown([toms], none, money, when).lines[0].dispute).toBeNull();
  });

  it("a refusal: some are said as they are, everything else in one plain sentence that names no reason", () => {
    // (Asked of the refusal itself, never of its English text: plans/171, part 3, rule 2.)
    for (const refusal of Object.values(COLLECT_REFUSALS)) expect(refusalForApp(new Refusal(refusal))).toBe(refusal);
    // The waiting message about a bank dispute (it can be about anyone's payment), and what an inner step said in its own words.
    for (const inner of ["Stripe has told us about a disputed charge and we are still checking which one. Please try again in a few minutes.", "Contribution not found.", "This account is closed. The founder's final collection is for it.", ""]) {
      expect(refusalForApp(new Refusal(inner)), inner).toBe("Collecting is not possible right now. Please try again in a few minutes.");
    }
    expect(refusalForApp(new Refusal(EARNINGS_REFUSALS.disputeWaiting))).toBe(EARNINGS_REFUSALS.notNow);
    // In a language that has no translation yet, the same English.
    for (const refusal of Object.values(COLLECT_REFUSALS)) expect(refusalForApp(new Refusal(refusal), "de")).toBe(refusal);
  });

  it("in another language the same lines, each written whole in ONE language", () => {
    // A made-up language that puts the moment first and the reason before the name.
    // (A translation is the same object with other sentences in it: the casts below say only that.)
    const box = { ...EARNINGS_BOX_WORDS, line: "<why></why> | {amount} | <what></what>", call: "<when></when> RUF", callAdded: "<when></when> RUF+", other: "ANDERES", from: { ...EARNINGS_BOX_WORDS.from, calls: "{calls, plural, one {# RUF} other {# RUFE}}", other: "ANDERES" } };
    const terms = { ...EARNINGS_TERMS, reasons: { ...EARNINGS_TERMS.reasons, readyOn: "<when></when> BEREIT", notYet: "NOCH NICHT" } };
    const written: string[] = [];
    const whenIn = (moment: Date, language: string) => {
      written.push(language);
      return `<${moment.toISOString()}>`;
    };
    const earnings = [share({ callId: "ready-call" }), share({ kind: "contribution", cents: 500 }), share({ heldBack: "not_yet", callId: "c1", dueAt: "2026-12-01T18:30:00.000Z" }), share({ kind: "contribution", cents: 700, heldBack: "not_yet" })];
    // Only some sentences of the line are translated: every line stays English, whole.
    const half = sharesShown(earnings, none, money, whenIn, earningsLines({ box: box as unknown as EarningsBoxWords, terms: terms as unknown as EarningsTerms, lists: LIST_WORDS, listsEnglish: LIST_WORDS, fee: FEE_TERMS }, "de"));
    expect(half.lines.map((one) => one.words.join(""))).toEqual(["Call on <2026-11-29T18:00:00.000Z>, $12.38: ready on <2026-12-01T18:30:00.000Z>", "Other earnings, $7.00: not ready yet"]);
    expect(half.from).toEqual(["1 call", "other earnings"]);
    expect(new Set(written)).toEqual(new Set(["en"]));
    // Every sentence of the line translated: the line is hers, in her order, and its moments are written in her language.
    const names = { call: box.call, callAdded: box.callAdded, expired: "ABGELAUFEN", expiredTo: "ABGELAUFEN BIS <when></when>", month: "MONAT", monthTo: "MONAT BIS <when></when>", other: box.other };
    const reasons = { readyOn: terms.reasons.readyOn, refundOnItsWay: "ERSTATTUNG", request: "ANFRAGE", answerApplying: "ANTWORT", beingSent: "PRUEFUNG", disputeOpen: "STREIT", disputeLost: "VERLOREN", notYet: terms.reasons.notYet, atStripeFrom: "STRIPE AB <when></when>", atStripe: "STRIPE", heldByApp: "VON {app} GEHALTEN" };
    const all = earningsLines({ box: { ...box, ...names, showAll: "ALLE {lines, plural, one {# ZEILE} other {# ZEILEN}}" } as unknown as EarningsBoxWords, terms: { ...terms, reasons } as unknown as EarningsTerms, lists: LIST_WORDS, listsEnglish: LIST_WORDS, fee: FEE_TERMS }, "de");
    written.length = 0;
    const hers = sharesShown(earnings, none, money, whenIn, all);
    expect(hers.lines.map((one) => one.words)).toEqual([["<2026-12-01T18:30:00.000Z>", " BEREIT", " | $12.38 | ", "<2026-11-29T18:00:00.000Z>", " RUF"], ["NOCH NICHT | $7.00 | ANDERES"]]);
    expect(new Set(written)).toEqual(new Set(["de"]));
    // (The words a list is joined with are not translated here, so what the ready amount is made of stays English, whole.)
    expect(hers.from).toEqual(["1 call", "other earnings"]);
    expect([1, 2].map((lines) => say(all.box.showAll, { lines }, "de"))).toEqual(["ALLE 1 ZEILE", "ALLE 2 ZEILEN"]);
  });
});

describe("what is ready to collect, line by line, for the app (plans/186)", () => {
  it("each ready call and member's month by name with its amount; what is not ready is left out", () => {
    const lines = readyShown([share({ cents: 1238, callId: "one" }), share({ cents: 600, callId: "one", added: true }), share({ kind: "member_expired", cents: 900 }), share({ cents: 1558, heldBack: "not_yet" })], when);
    expect(lines).toEqual([
      { what: ["Call on ", "<2026-11-29T18:00:00.000Z>"], share: "$12.38", callId: "one" },
      { what: ["Call on ", "<2026-11-29T18:00:00.000Z>", " (added time)"], share: "$6.00", callId: "one" },
      { what: [expect.any(String), "<2026-11-30T00:00:00.000Z>"], share: "$9.00", callId: null },
    ]);
    expect(readyShown([], when)).toEqual([]);
  });

  it("a tip and a contribution are one line together, with the amount alone: nothing else of them reaches the app", () => {
    const lines = readyShown([share({ cents: 1238 }), share({ kind: "contribution", cents: 500, project: "A cookbook", tip: { callId: "call-9", callStartsAt: at("2026-11-20T10:00:00.000Z") } as never }), share({ kind: "contribution", cents: 700, project: "A cookbook" })], when);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toEqual({ what: ["Other earnings"], share: "$12.00", callId: null });
    expect(text(lines)).not.toMatch(/cookbook|call-9|2026-11-20|tip/i);
  });
});
