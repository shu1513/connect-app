import { describe, expect, it, vi } from "vitest";

// The money formatter lives beside code that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import type { Payment } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { COLLECTED_WORDS } from "@/lib/payments/rules";
import type { QualitySummary } from "@/lib/quality/summary";
import { answerLine, askWords, chargeLabel, giveBackButton, giveBackWords, notConfirmed, reasonElsewhere, recordWords, refundLineWords, requestWords, sureAfterLine, sureAnswerLine, sureDecline, sureGiveBack, sureGiveBackTitle, type RequestInput } from "./refund-words";
import { APP_NAME } from "@/lib/home/app-name";
import { REFUND_TERMS, REFUND_WORDS } from "@/lib/home/refund-words";
import { sentencesOf, translated } from "@/lib/home/translated";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";
import { ENGLISH_REFUND, type RefundSaid } from "@/lib/refunds/said";

const names = { host: "Maya", customer: "Dana" };
const said = (parts: Part[] | undefined | null) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `<${part.time}>`)).join("");
const ASKED = new Date("2026-11-20T18:00:00.000Z");
const BY = new Date("2026-11-21T17:00:00.000Z");
const CALL = new Date("2026-11-20T16:00:00.000Z");

const input = (over: Partial<RequestInput> = {}, request: Partial<RequestInput["request"]> = {}): RequestInput => ({
  role: "host",
  names,
  request: { status: "asked", reason: "connection", note: "It froze.", askedAt: ASKED, decidedAt: null, decidedAs: null, message: null, ...request },
  answers: [],
  answered: false,
  nothingAtStake: false,
  beingDecided: false,
  answerBy: BY,
  charges: [{ paymentId: "p1", label: "The call itself", recordCents: 2000, bookedCents: 2000 }],
  callAt: CALL,
  fromMembership: false,
  monthFrozen: false,
  deciding: true,
  ...over,
});

describe("asking for a refund", () => {
  it("says until when, who decides, and offers the two reasons", () => {
    const words = askWords(names, BY);
    expect(said(words.intro)).toBe(`If something went wrong on this call, you can ask Maya for a refund until <${BY.toISOString()}>. Maya decides.`);
    // While the app may answer a clear case by itself (plans/77), "Maya decides" alone would not be true.
    expect(said(askWords(names, BY, true).intro)).toBe(
      `If something went wrong on this call, you can ask Maya for a refund until <${BY.toISOString()}>. Maya decides. For a connection issue, if "Call connection" clearly shows that Maya's connection was bad, you get an automatic refund.`,
    );
    expect(words.reasons.map((one) => `${one.reason}: ${one.label} / ${one.noteLabel}`)).toEqual(["connection: Connection issue / What went wrong? (optional, one or two sentences)", "other: Something else / What went wrong? (one or two sentences)"]);
  });
});

describe("a refund request", () => {
  it("says who asked and why, to each in their own words", () => {
    expect(said(requestWords(input()).asked)).toBe(`Dana asked for a refund for the <${CALL.toISOString()}> call. Reason: Connection issue.`);
    expect(said(requestWords(input({ role: "customer", deciding: false })).asked)).toMatch(/^You asked for a refund for the /);
    expect(requestWords(input()).note).toBe('"It froze."');
  });

  it("BEFORE the money is taken the host is asked what to charge, and never offered a refund's words", () => {
    const words = requestWords(input());
    expect(said(words.answer?.intro)).toBe(`Answer by <${BY.toISOString()}>. You can collect this call's money once you have answered.`);
    expect(words.answer?.charges).toEqual([{ paymentId: "p1", label: "The call itself", legend: "The call itself: $20.00 by the call's record", full: "No refund", less: "Partial refund:", lessField: "Partial refund, in US dollars", lessHint: "US dollars", nothing: "Full refund", lessMostCents: 1950, lessOver: 'A partial refund can be $19.50 at most. For more, choose "Full refund".' }]);
    expect(words.answer?.messageLabel).toBe("Message to Dana (optional)");
    expect(words.answer?.small).toBe("An answer cannot be changed afterwards.");
    expect(words.decline).toBeNull();
    expect(requestWords(input({ charges: [{ paymentId: "p1", label: "The call itself", recordCents: null, bookedCents: 2000 }] })).answer?.charges[0].legend).toBe("The call itself (the record is not final yet)");
  });

  it("AFTER the money was taken the host can say no here, and is never asked what to charge", () => {
    const withForm = [{ paymentId: "p1", label: "The call itself", paidCents: 5000, member: false }];
    const words = requestWords(input({ charges: [], answerBy: null, afterCharges: withForm }));
    expect(words.answer).toBeNull();
    // Where no payment has a form to give back with (she has collected, or the founder answers in her place), none is pointed to.
    expect(requestWords(input({ charges: [], answerBy: null })).decline?.intro).toBe("The money for this call has been taken. You can collect this call's money once you have answered.");
    expect(words.decline).toEqual({ intro: "The money for this call has been taken. To answer, give a refund with the form in the payment below (all or part), or say no here. You can collect this call's money once you have answered.", messageLabel: "Message to Dana (optional)", button: "No refund" });
    // On the phone the form to give back is a box of its own, under this one.
    expect(requestWords(input({ charges: [], answerBy: null, app: true, afterCharges: withForm })).decline?.intro).toMatch(/^The money for this call has been taken\. To answer, give a refund with the form below \(all or part\), or say no here\./);
  });

  it("a member's call and a frozen month have their own sentences", () => {
    expect(said(requestWords(input({ fromMembership: true })).answer?.intro)).toMatch(/^Nothing has been used from the member's membership for this call yet\. If you answer before /);
    expect(said(requestWords(input({ fromMembership: true, monthFrozen: true })).answer?.intro)).toMatch(/^This month's membership payment is frozen because of a dispute at the member's bank\./);
    expect(said(requestWords(input({ role: "customer", deciding: false, fromMembership: true })).standing?.words)).toMatch(/^Waiting for Maya's answer\. Nothing of your membership time is used for this call before /);
  });

  it("only whoever decides gets a form; the customer is told that it waits", () => {
    const words = requestWords(input({ role: "customer", deciding: false }));
    expect(words.answer).toBeNull();
    expect(words.decline).toBeNull();
    expect(said(words.standing?.words)).toBe(`Waiting for Maya's answer. Nothing is taken from your card before <${BY.toISOString()}> unless Maya answers sooner. If there is no answer by then, the charge is taken in full; Maya can still refund you afterwards.`);
    expect(said(requestWords(input({ role: "customer", deciding: false, charges: [], answerBy: null })).standing?.words)).toBe("Waiting for Maya's answer. The money for this call has been taken; a refund is still possible.");
  });

  it("a charge that is being taken or looked at, and nothing charged, are said as that, with nothing to answer", () => {
    const being = requestWords(input({ beingDecided: true, charges: [], answerBy: null }));
    expect(said(being.standing?.words)).toMatch(/^The charge for this call is still being decided/);
    expect(being.answer ?? being.decline).toBeNull();
    const nothing = requestWords(input({ nothingAtStake: true, charges: [], answerBy: null }));
    expect(said(nothing.standing?.words)).toBe("Nothing was charged for this call, so there is nothing to refund. The payment below says why.");
    expect(nothing.answer ?? nothing.decline).toBeNull();
    const refunded = requestWords(input({ answered: true, charges: [], answerBy: null }));
    // In the words of the answer itself, as "Past calls" says it.
    expect(said(refunded.standing?.words)).toBe("Answered: partial refund.");
    expect(said(requestWords(input({ answered: true, charges: [], answerBy: null, givenBackAll: true })).standing?.words)).toBe("Answered: full refund.");
    expect(refunded.answer ?? refunded.after ?? refunded.decline).toBeNull();
  });

  it("after the money was taken the host answers in the one box, with the same three choices", () => {
    const taken = { charges: [], answerBy: null, afterCharges: [{ paymentId: "p1", label: "The call itself", paidCents: 5000, member: false }, { paymentId: "p2", label: "The 15 minutes added during the call", paidCents: 1500, member: true }] };
    const { after, answer } = requestWords(input(taken));
    expect(answer).toBeNull();
    expect(after?.intro).toBe("You can collect this call's money once you have answered.");
    expect(after?.charges.map((charge) => charge.legend)).toEqual(["The call itself: $50.00 charged", "The 15 minutes added during the call: $15.00 of membership time used"]);
    expect(after?.charges[0]).toMatchObject({ nothing: "Full refund", less: "Partial refund:", full: "No refund", fullCents: 5000, lessMostCents: 4999, lessOver: 'A partial refund can be $49.99 at most. For more, choose "Full refund".' });
    expect([after?.messageLabel, after?.send, after?.small]).toEqual(["Message to Dana (optional)", "Send answer", "A refund cannot be taken back afterwards."]);
    // The question the app asks once more names what goes back.
    expect(sureAfterLine("The call itself", "nothing", 5000)).toBe("The call itself: full refund of $50.00");
    expect(sureAfterLine("The call itself", "less", 2000)).toBe("The call itself: partial refund of $20.00");
    expect(sureAfterLine("The call itself", "full", 0)).toBe("The call itself: no refund");
    // Not for the founder in her place (she has her own refund page), not for the customer, and not once nothing can be given back: then "no refund" alone, as before.
    expect(requestWords(input({ ...taken, role: "admin" })).after).toBeNull();
    expect(requestWords(input({ ...taken, role: "admin" })).decline?.button).toBe("No refund");
    expect(requestWords(input({ ...taken, role: "customer", deciding: false })).after).toBeNull();
    expect(requestWords(input({ charges: [], answerBy: null, afterCharges: [] })).after).toBeNull();
    // An app built before the one box still reads "no refund" beside it.
    expect(requestWords(input(taken)).decline?.button).toBe("No refund");
  });

  it("an answer is read back with who gave it, and each charge's line", () => {
    const answeredAt = new Date("2026-11-20T20:00:00.000Z");
    const words = requestWords(input({ answered: true, charges: [], answers: [{ choice: "full", maxCents: null }, { choice: "less", maxCents: 700 }] }, { status: "answered", decidedAt: answeredAt, decidedAs: "host", message: "Sorry." }));
    // (Read by the host who answered: "You", not her own name.)
    expect(said(words.decided?.head)).toBe(`You answered on <${answeredAt.toISOString()}>:`);
    expect(words.decided?.lines).toEqual(["Charge 1: no refund", "Charge 2: partial refund: no more than $7.00 is charged"]);
    expect(words.message).toBe('My message: "Sorry."');
    expect(words.standing).toBeNull();
    expect(said(requestWords(input({ answered: true }, { status: "declined", decidedAt: answeredAt, decidedAs: "host" })).decided?.head)).toBe(`You answered on <${answeredAt.toISOString()}>: no refund.`);
    expect(said(requestWords(input({ answered: true }, { status: "closed", decidedAt: answeredAt, decidedAs: "admin" })).decided?.head)).toBe(`${APP_NAME} closed this request on <${answeredAt.toISOString()}>.`);
  });

  it("what a person at Connect typed is on the website, and never sent to the phone app; the host's own message is", () => {
    const byConnect = { status: "declined", decidedAt: ASKED, decidedAs: "admin", message: "We looked at the record." };
    expect(requestWords(input({ answered: true }, byConnect)).message).toBe(`Message from ${APP_NAME}: "We looked at the record."`);
    expect(requestWords(input({ answered: true, app: true }, byConnect)).message).toBe(reasonElsewhere());
    expect(requestWords(input({ answered: true, app: true }, { ...byConnect, decidedAs: "host" })).message).toBe('My message: "We looked at the record."');
    expect(refundLineWords(`Refund of $5.00 by ${APP_NAME}: sent`, { reason: "A typed reason.", decidedAs: "admin" })).toBe(`Refund of $5.00 by ${APP_NAME}: sent. Message: "A typed reason."`);
    expect(refundLineWords(`Refund of $5.00 by ${APP_NAME}: sent`, { reason: "A typed reason.", decidedAs: "admin" }, true)).toBe(`Refund of $5.00 by ${APP_NAME}: sent. ${reasonElsewhere()}`);
    expect(refundLineWords("Refund of $5.00 by the host: sent", { reason: "Sorry about the noise.", decidedAs: "host" }, true)).toBe('Refund of $5.00 by the host: sent. Message: "Sorry about the noise."');
    expect(refundLineWords("Refund of $5.00 by the host: sent", { reason: null, decidedAs: "host" })).toBe("Refund of $5.00 by the host: sent");
  });
});

describe("giving money back", () => {
  const charged = { kind: "card", status: "charged", chargedCents: 4000, refundedCents: 500, transferStatus: "due", disputeOpen: false } as unknown as Payment;
  const back = (payment: Partial<Payment> = {}, over: { role?: "host" | "customer" | "admin"; monthFrozen?: boolean } = {}) => giveBackWords({ payment: { ...charged, ...payment } as Payment, role: over.role ?? "host", monthFrozen: over.monthFrozen ?? false });

  it("the host can give back what is left, until her share is sent", () => {
    const { form, collected } = back();
    expect(form?.label).toBe("Refund to the customer (US dollars, up to $35.00)");
    expect(form?.button).toBe("Refund");
    // Folded to one line until it is pressed: "Refund more" after a refund, "Refund" before any.
    expect(form?.open).toBe("Refund more");
    expect(back({ refundedCents: 0 }).form?.open).toBe("Refund");
    expect(back({ kind: "member_call" }).form?.open).toBe("Give back more");
    expect(form?.maxCents).toBe(3500);
    expect(collected).toBeNull();
    expect(back({ kind: "member_call" }).form?.label).toBe("Give back to the member (US dollars, up to $35.00)");
    expect(back({ kind: "member_call" }).form?.button).toBe("Give back");
  });

  it("after she has collected: the sentence the step itself refuses with, and no form", () => {
    expect(back({ transferStatus: "sent" })).toEqual({ form: null, collected: COLLECTED_WORDS.card });
    expect(back({ transferStatus: "sent", kind: "member_call" })).toEqual({ form: null, collected: COLLECTED_WORDS.member });
    // A call of a month charged in the host's name carries no money of its own: the month's payment says whether she collected.
    expect(giveBackWords({ payment: { ...charged, kind: "member_call", transferStatus: "not_owed" } as Payment, role: "host", monthFrozen: false, monthCollected: true })).toEqual({ form: null, collected: COLLECTED_WORDS.member });
  });

  it("nothing for anyone else, nor while the money is not taken, a bank disputes it, or nothing is left", () => {
    const none = { form: null, collected: null };
    expect(back({}, { role: "customer" })).toEqual(none);
    expect(back({}, { role: "admin" })).toEqual(none);
    expect(back({ transferStatus: "sent" }, { role: "customer" })).toEqual(none);
    expect(back({ status: "held", chargedCents: null })).toEqual(none);
    expect(back({ refundedCents: 4000 })).toEqual(none);
    expect(back({ disputeOpen: true })).toEqual(none);
    expect(back({}, { monthFrozen: true })).toEqual(none);
  });

  it("the question asked once more names the amount, in each moment's own words", () => {
    expect(sureGiveBack(1250, false)).toBe("Refund $12.50 to the customer? A refund cannot be taken back afterwards.");
    expect(sureGiveBack(1250, true)).toBe("Give $12.50 back to the member? It cannot be taken back afterwards.");
    expect(sureAnswerLine("The call itself", "full", null, 2000)).toBe("The call itself: no refund ($20.00 is charged).");
    expect(sureAnswerLine("The call itself", "full", null, null)).toBe("The call itself: no refund.");
    expect(sureAnswerLine("The call itself", "less", 700, 2000)).toBe("The call itself: partial refund of $13.00 ($7.00 is charged).");
    expect(sureAnswerLine("The call itself", "less", 700, null)).toBe("The call itself: partial refund: no more than $7.00 is charged.");
    expect(sureAnswerLine("The call itself", "nothing", null, 2000)).toBe("The call itself: full refund.");
  });
});

describe("a call paid in another money (plans/182, part 10): each amount in the money of its payment, the typed field named after it", () => {
  const audCharge = { paymentId: "p1", label: "The call itself", recordCents: 2000, bookedCents: 2000, currency: "aud" };

  it("BEFORE the money is taken: the legend, the field's name, its hint and the red line", () => {
    expect(requestWords(input({ charges: [audCharge] })).answer?.charges).toEqual([
      { paymentId: "p1", label: "The call itself", legend: "The call itself: A$20.00 by the call's record", full: "No refund", less: "Partial refund:", lessField: "Partial refund, in Australian dollars", lessHint: "Australian dollars", nothing: "Full refund", lessMostCents: 1950, lessOver: 'A partial refund can be A$19.50 at most. For more, choose "Full refund".' },
    ]);
    // Named as US dollars, the box is the one a call without a money gets.
    expect(requestWords(input({ charges: [{ ...audCharge, currency: "usd" }] }))).toEqual(requestWords(input()));
    // Each charge by its own payment.
    const mixed = requestWords(input({ charges: [audCharge, { paymentId: "p2", label: "The 15 minutes added during the call", recordCents: 1500, bookedCents: 1500 }] })).answer?.charges ?? [];
    expect(mixed.map((charge) => [charge.legend, charge.lessField, charge.lessHint])).toEqual([
      ["The call itself: A$20.00 by the call's record", "Partial refund, in Australian dollars", "Australian dollars"],
      ["The 15 minutes added during the call: $15.00 by the call's record", "Partial refund, in US dollars", "US dollars"],
    ]);
  });

  it("a money of a host's country is named inside the sentence, in the sentence's own language (plans/189)", () => {
    const sek = { ...audCharge, currency: "sek" };
    expect(requestWords(input({ charges: [sek] })).answer?.charges[0]).toMatchObject({ lessField: "Partial refund, in Swedish kronor", lessHint: "Swedish kronor" });
    // A reader in French whose sentences still wait in English: the name inside the sentence is English too, so
    // nothing reads "Partial refund, in couronnes suédoises". The name that stands alone is the reader's.
    const french = requestWords(input({ charges: [sek], said: { ...ENGLISH_REFUND, language: "fr" } })).answer?.charges[0];
    expect(french?.lessField).toBe("Partial refund, in Swedish kronor");
    expect(french?.lessHint).not.toBe("Swedish kronor");
  });

  it("AFTER the money was taken: the same, for a charge by card and for member time", () => {
    const taken = { charges: [], answerBy: null, afterCharges: [{ paymentId: "p1", label: "The call itself", paidCents: 5000, member: false, currency: "aud" }, { paymentId: "p2", label: "The 15 minutes added during the call", paidCents: 1500, member: true, currency: "aud" }] };
    const { after } = requestWords(input(taken));
    expect(after?.charges.map((charge) => charge.legend)).toEqual(["The call itself: A$50.00 charged", "The 15 minutes added during the call: A$15.00 of membership time used"]);
    expect(after?.charges[0]).toMatchObject({ lessField: "Partial refund, in Australian dollars", lessHint: "Australian dollars", fullCents: 5000, lessMostCents: 4999, lessOver: 'A partial refund can be A$49.99 at most. For more, choose "Full refund".' });
    const usd = { ...taken, afterCharges: taken.afterCharges.map((charge) => ({ ...charge, currency: "usd" })) };
    const plain = { ...taken, afterCharges: taken.afterCharges.map(({ paymentId, label, paidCents, member }) => ({ paymentId, label, paidCents, member })) };
    expect(requestWords(input(usd))).toEqual(requestWords(input(plain)));
    expect(requestWords(input(plain)).after?.charges[0]).toMatchObject({ legend: "The call itself: $50.00 charged", lessField: "Partial refund, in US dollars", lessHint: "US dollars" });
  });

  it("an answer read back, and the questions asked once more", () => {
    const answeredAt = new Date("2026-11-20T20:00:00.000Z");
    const words = requestWords(input({ answered: true, charges: [], answers: [{ choice: "full", maxCents: null, currency: "aud" }, { choice: "less", maxCents: 700, currency: "aud" }] }, { status: "answered", decidedAt: answeredAt, decidedAs: "host" }));
    expect(words.decided?.lines).toEqual(["Charge 1: no refund", "Charge 2: partial refund: no more than A$7.00 is charged"]);
    expect(answerLine("less", 700, null, ENGLISH_REFUND, "aud")).toBe("partial refund: no more than A$7.00 is charged");
    expect(sureAnswerLine("The call itself", "full", null, 2000, ENGLISH_REFUND, "aud")).toBe("The call itself: no refund (A$20.00 is charged).");
    expect(sureAnswerLine("The call itself", "less", 700, 2000, ENGLISH_REFUND, "aud")).toBe("The call itself: partial refund of A$13.00 (A$7.00 is charged).");
    expect(sureAnswerLine("The call itself", "less", 700, null, ENGLISH_REFUND, "aud")).toBe("The call itself: partial refund: no more than A$7.00 is charged.");
    expect(sureAfterLine("The call itself", "nothing", 5000, ENGLISH_REFUND, "aud")).toBe("The call itself: full refund of A$50.00");
    expect(sureAfterLine("The call itself", "less", 2000, ENGLISH_REFUND, "aud")).toBe("The call itself: partial refund of A$20.00");
    expect(sureGiveBack(1250, false, ENGLISH_REFUND, "aud")).toBe("Refund A$12.50 to the customer? A refund cannot be taken back afterwards.");
    expect(sureGiveBack(1250, true, ENGLISH_REFUND, "aud")).toBe("Give A$12.50 back to the member? It cannot be taken back afterwards.");
    // Named as US dollars, each is the sentence it always was.
    expect([answerLine("less", 700, null, ENGLISH_REFUND, "usd"), sureAfterLine("The call itself", "less", 2000, ENGLISH_REFUND, "usd"), sureGiveBack(1250, false, ENGLISH_REFUND, "usd")]).toEqual([answerLine("less", 700), sureAfterLine("The call itself", "less", 2000), sureGiveBack(1250, false)]);
  });

  it("giving money back: the field says the money and the most in it", () => {
    const charged = { kind: "card", status: "charged", chargedCents: 4000, refundedCents: 500, transferStatus: "due", disputeOpen: false, currency: "aud" } as unknown as Payment;
    const back = (payment: Partial<Payment> = {}) => giveBackWords({ payment: { ...charged, ...payment } as Payment, role: "host", monthFrozen: false });
    expect(back().form).toMatchObject({ label: "Refund to the customer (Australian dollars, up to A$35.00)", button: "Refund", open: "Refund more", maxCents: 3500 });
    expect(back({ kind: "member_call" }).form).toMatchObject({ label: "Give back to the member (Australian dollars, up to A$35.00)", button: "Give back", maxCents: 3500 });
    // US dollars, named: word for word what it was.
    expect(back({ currency: "usd" }).form?.label).toBe("Refund to the customer (US dollars, up to $35.00)");
    expect(back({ currency: "usd", kind: "member_call" }).form?.label).toBe("Give back to the member (US dollars, up to $35.00)");
  });

  it("the new names stand beside the old ones, which are word for word what they were", () => {
    expect([REFUND_WORDS.partialField, REFUND_WORDS.dollars, REFUND_WORDS.giveBackLabel, REFUND_WORDS.refundLabel]).toEqual(["Partial refund, in US dollars", "US dollars", "Give back to the member (US dollars, up to {amount})", "Refund to the customer (US dollars, up to {amount})"]);
    expect([REFUND_WORDS.partialFieldAud, REFUND_WORDS.dollarsAud, REFUND_WORDS.giveBackLabelAud, REFUND_WORDS.refundLabelAud]).toEqual([
      "Partial refund, in Australian dollars",
      "Australian dollars",
      "Give back to the member (Australian dollars, up to {amount})",
      "Refund to the customer (Australian dollars, up to {amount})",
    ]);
  });
});

describe("the call's connection record", () => {
  const times = { excellent: 80, good: 0, poor: 15, lost: 0, reported: 95, unknown: 1705 };
  const faked = { excellent: 0, good: 0, poor: 1800, lost: 0, reported: 1800, unknown: 0 };
  const summary: QualitySummary = {
    callSeconds: 1800,
    anyNotes: true,
    host: { connections: [{ from: "2026-11-20T17:00:00.000Z", until: "2026-11-20T17:10:00.000Z", ended: "timed_out" }, { from: "2026-11-20T17:11:00.000Z", until: null, ended: null }], ownBrowser: { ...times, good: 60 }, otherBrowser: faked },
    customer: { connections: [], ownBrowser: { ...times, lost: 30 }, otherBrowser: times },
    server: { any: true, host: times, customer: { ...times, excellent: 0 } },
  };

  it("is the trusted record, one row for each person, and when each was connected; no figure but the lengths at each grade", () => {
    const words = recordWords(summary, names);
    expect(words.unknown).toBeNull();
    expect(words.source).toBeNull();
    expect(words.columns).toEqual(["Excellent", "Good", "Poor", "Lost", "Unknown"]);
    expect(words.rows).toEqual([
      { label: "Maya", cells: ["1:20", "—", "0:15", "—", "28:25"] },
      { label: "Dana", cells: ["—", "—", "0:15", "—", "28:25"] },
    ]);
    expect(words.connections.map(said)).toEqual([
      "Maya: connected from <2026-11-20T17:00:00.000Z> until <2026-11-20T17:10:00.000Z>. The video service reported that the connection timed out.",
      "Maya: connected from <2026-11-20T17:11:00.000Z>. The video service sent no message that this connection ended.",
      "Dana: the video service recorded no connection inside the call's time.",
    ]);
    expect(words.about.lines).toEqual(["Approximate times, as the video service reported them.", "A missing report does not show that a connection worked.", "This is only a connection check. We cannot see or hear your call."]);
    expect(JSON.stringify(words)).not.toContain("1800");
    expect(JSON.stringify(words)).not.toMatch(/browser|device/);
  });

  it("is not moved by anything a browser reported while there is a trusted record", () => {
    const honest = { ...summary, host: { ...summary.host, otherBrowser: times }, anyNotes: false };
    expect(recordWords(summary, names)).toEqual(recordWords(honest, names));
  });

  it("without a trusted record shows what each person's own device reported, and says so", () => {
    for (const without of [{ ...summary, server: { ...summary.server!, any: false } }, { ...summary, server: undefined }]) {
      const words = recordWords(without, names);
      expect(words.source).toBe("Reported by the two devices.");
      expect(words.unknown).toBeNull();
      // Each person's OWN device: never what the other person's device said about them.
      expect(words.rows).toEqual([
        { label: "Maya", cells: ["1:20", "1:00", "0:15", "—", "28:25"] },
        { label: "Dana", cells: ["1:20", "—", "0:15", "0:30", "28:25"] },
      ]);
      expect(words.about.lines[0]).toBe("Approximate times, as each person's own device reported them.");
    }
  });

  it("says that quality is unknown when there is neither, and still shows the connections", () => {
    const silent = { ...times, excellent: 0, poor: 0, reported: 0, unknown: 1800 };
    // (A device that only reported about the OTHER person has said nothing that is shown.)
    const words = recordWords({ ...summary, server: undefined, host: { ...summary.host, ownBrowser: silent }, customer: { ...summary.customer, ownBrowser: silent } }, names);
    expect(words.unknown).toBe("No connection reports; quality unknown.");
    expect(words.source).toBeNull();
    expect(words.rows).toEqual([]);
    expect(words.connections).toHaveLength(3);
  });
});

describe("the small sentences of the box, word for word (plans/171, part 4, piece 4f)", () => {
  it("what a step answers with, and the questions asked once more", () => {
    expect(notConfirmed(true)).toBe("We could not confirm what happened. Look again to see where the request stands before trying again.");
    expect(notConfirmed(false)).toBe("We could not confirm what happened. Reload this page to see where the request stands before trying again.");
    expect(reasonElsewhere()).toBe(`The reason is on the ${APP_NAME} website, on this call's results page.`);
    expect(sureDecline("Dana")).toBe("Dana is told that there is no refund. An answer cannot be changed afterwards.");
    expect([giveBackButton(true), giveBackButton(false), sureGiveBackTitle(true), sureGiveBackTitle(false)]).toEqual(["Give back", "Refund", "Give back?", "Refund?"]);
    expect([REFUND_TERMS.sureAnswerTitle, REFUND_TERMS.sureDeclineTitle, REFUND_WORDS.sureNo, REFUND_WORDS.lookAgain]).toEqual(["Send this answer?", "No refund?", "Not yet", "Look again"]);
    expect([answerLine("nothing", null), answerLine("less", 700), answerLine("full", null)]).toEqual(["full refund", "partial refund: no more than $7.00 is charged", "no refund"]);
    expect([answerLine("nothing", null, 1), answerLine("less", 700, 2), answerLine("full", null, 3)]).toEqual(["Charge 1: full refund", "Charge 2: partial refund: no more than $7.00 is charged", "Charge 3: no refund"]);
  });

  it("what a charge is for: a counted thing has its own form for one", () => {
    expect(chargeLabel(null)).toBe("The call itself");
    expect(chargeLabel(15)).toBe("The 15 minutes added during the call");
    expect(chargeLabel(1)).toBe("The 1 minute added during the call");
  });

  it("the founder's own words stand as she chose them", () => {
    expect(REFUND_WORDS.status).toEqual({ asked: "Refund requested", full: "Full refund", partial: "Partial refund", none: "No refund", closed: "Refund request closed" });
    expect([REFUND_WORDS.reasonConnection, REFUND_WORDS.record.title]).toEqual(["Connection issue", "Call connection"]);
    // A customer is never told "declined".
    for (const one of [REFUND_WORDS, REFUND_TERMS, REFUND_REFUSALS].flatMap((words) => sentencesOf(words))) expect(one.english, one.name).not.toMatch(/declined/i);
  });
});

describe("the box in another language: each sentence whole, in that language's own order (a made-up translation)", () => {
  const german: RefundSaid = {
    ...ENGLISH_REFUND,
    language: "de",
    refund: translated(REFUND_WORDS, {
      askedName: [REFUND_WORDS.askedName, "Für das Gespräch vom <call></call> bat {customer} um eine Rückerstattung. Grund: {reason}"],
      "reasonsRead.connection": [REFUND_WORDS.reasonsRead.connection, "Verbindungsproblem."],
      "record.connectedUntil": [REFUND_WORDS.record.connectedUntil, "{name}: bis <until></until> verbunden, seit <from></from>."],
      legendRecord: [REFUND_WORDS.legendRecord, "{amount} laut Aufzeichnung: {label}"],
      "status.full": [REFUND_WORDS.status.full, "Volle Rückerstattung"],
    }),
    terms: translated(REFUND_TERMS, {
      answerBy: [REFUND_TERMS.answerBy, "Bis <by></by> antworten."],
      afterFull: [REFUND_TERMS.afterFull, "Volle Rückerstattung von {amount}: {label}"],
    }),
    refusals: translated(REFUND_REFUSALS, { partialAtMost: [REFUND_REFUSALS.partialAtMost, "Höchstens {amount} als Teilrückerstattung."] }),
  };

  it("a moment stands where the language puts it, and a sentence that still waits is said in English", () => {
    const words = requestWords(input({ said: german }));
    expect(said(words.asked)).toBe(`Für das Gespräch vom <${CALL.toISOString()}> bat Dana um eine Rückerstattung. Grund: Verbindungsproblem.`);
    // "Answer by" is translated; the sentence after it still waits, and is said in English.
    expect(said(words.answer?.intro)).toBe(`Bis <${BY.toISOString()}> antworten. You can collect this call's money once you have answered.`);
    expect(words.answer?.charges[0]).toMatchObject({ legend: "$20.00 laut Aufzeichnung: The call itself", nothing: "Volle Rückerstattung", full: "No refund", lessOver: "Höchstens $19.50 als Teilrückerstattung." });
    expect(sureAfterLine("The call itself", "nothing", 5000, german)).toBe("Volle Rückerstattung von $50.00: The call itself");
    expect(sureAfterLine("The call itself", "less", 2000, german)).toBe("The call itself: partial refund of $20.00");
  });

  it("the reason inside a sentence follows that sentence: never half one language and half another", () => {
    const waiting: RefundSaid = { ...german, refund: translated(REFUND_WORDS, { "reasonsRead.connection": [REFUND_WORDS.reasonsRead.connection, "Verbindungsproblem."] }) };
    expect(said(requestWords(input({ said: waiting })).asked)).toBe(`Dana asked for a refund for the <${CALL.toISOString()}> call. Reason: Connection issue.`);
  });

  it("when a person was connected: the two moments in the language's order", () => {
    const silent = { excellent: 0, good: 0, poor: 0, lost: 0, reported: 0, unknown: 1800 };
    const summary: QualitySummary = { callSeconds: 1800, anyNotes: false, host: { connections: [{ from: "2026-11-20T17:00:00.000Z", until: "2026-11-20T17:10:00.000Z", ended: null }], ownBrowser: silent, otherBrowser: silent }, customer: { connections: [], ownBrowser: silent, otherBrowser: silent } };
    const record = recordWords(summary, names, german);
    expect(said(record.connections[0])).toBe("Maya: bis <2026-11-20T17:10:00.000Z> verbunden, seit <2026-11-20T17:00:00.000Z>.");
    expect(record.title).toBe("Call connection");
  });
});

describe("a label or a stand-in INSIDE a sentence follows that sentence (a made-up partial translation: the labels are done, the sentences a person relies on wait)", () => {
  // A round of translating may do the ordinary labels and hold "refund-terms" back for the lawyer.
  const german: RefundSaid = {
    ...ENGLISH_REFUND,
    language: "de",
    refund: translated(REFUND_WORDS, {
      chargeCall: [REFUND_WORDS.chargeCall, "Das Gespräch selbst"],
      chargeAdded: [REFUND_WORDS.chargeAdded, "Die {minutes, plural, one {# zusätzliche Minute} other {# zusätzlichen Minuten}}"],
      legendRecord: [REFUND_WORDS.legendRecord, "{amount} laut Aufzeichnung: {label}"],
      askedName: [REFUND_WORDS.askedName, "Für das Gespräch vom <call></call> bat {customer} um eine Rückerstattung. Grund: {reason}"],
      "record.connectedUntil": [REFUND_WORDS.record.connectedUntil, "{name}: bis <until></until> verbunden, seit <from></from>."],
      answeredName: [REFUND_WORDS.answeredName, "Am <when></when> antwortete {name}:"],
    }),
    terms: translated(REFUND_TERMS, { afterFull: [REFUND_TERMS.afterFull, "Volle Rückerstattung von {amount}: {label}"] }),
    theHost: "die Gastgeberin",
    theCustomer: "der Kunde",
  };
  /** A charge's label as the page's reading hands it over: in the reader's words and in English. */
  const label = (added: number | null, words: RefundSaid = german) => ({ said: chargeLabel(added, words), english: chargeLabel(added) });
  /** The two people of a call whose names are both missing. */
  const nobody = { host: { said: german.theHost, english: ENGLISH_REFUND.theHost }, customer: { said: german.theCustomer, english: ENGLISH_REFUND.theCustomer } };

  it("a charge's label: translated inside a translated sentence, English inside one that waits", () => {
    expect(label(null)).toEqual({ said: "Das Gespräch selbst", english: "The call itself" });
    // The questions asked once more are "refund-terms": they wait, so the label inside them is English too. Never "Das Gespräch selbst: no refund ($15.50 is charged)."
    expect(sureAnswerLine(label(null), "full", null, 1550, german)).toBe("The call itself: no refund ($15.50 is charged).");
    expect(sureAnswerLine(label(null), "full", null, null, german)).toBe("The call itself: no refund.");
    expect(sureAnswerLine(label(15), "less", 700, 2000, german)).toBe("The 15 minutes added during the call: partial refund of $13.00 ($7.00 is charged).");
    expect(sureAnswerLine(label(1), "less", 700, null, german)).toBe("The 1 minute added during the call: partial refund: no more than $7.00 is charged.");
    expect(sureAnswerLine(label(null), "nothing", null, 2000, german)).toBe("The call itself: full refund.");
    expect(sureAfterLine(label(null), "full", 0, german)).toBe("The call itself: no refund");
    expect(sureAfterLine(label(null), "less", 2000, german)).toBe("The call itself: partial refund of $20.00");
    // One of them is translated: the label inside it is the reader's.
    expect(sureAfterLine(label(null), "nothing", 5000, german)).toBe("Volle Rückerstattung von $50.00: Das Gespräch selbst");
    expect(sureAfterLine(label(15), "nothing", 5000, german)).toBe("Volle Rückerstattung von $50.00: Die 15 zusätzlichen Minuten");
  });

  it("the legends over the three choices: each takes the label of its own language", () => {
    const before = requestWords(input({ said: german, charges: [{ paymentId: "p1", label: label(null), recordCents: 2000, bookedCents: 2000 }, { paymentId: "p2", label: label(15), recordCents: null, bookedCents: 1500 }] })).answer?.charges;
    // "{label}: {amount} by the call's record" is translated; "{label} (the record is not final yet)" waits.
    expect(before?.map((charge) => charge.legend)).toEqual(["$20.00 laut Aufzeichnung: Das Gespräch selbst", "The 15 minutes added during the call (the record is not final yet)"]);
    // The label goes on as it came, for the question asked once more.
    expect(before?.[0].label).toEqual({ said: "Das Gespräch selbst", english: "The call itself" });
    const after = requestWords(input({ said: german, charges: [], answerBy: null, afterCharges: [{ paymentId: "p1", label: label(null), paidCents: 5000, member: false }, { paymentId: "p2", label: label(15), paidCents: 1500, member: true }] })).after?.charges;
    expect(after?.map((charge) => charge.legend)).toEqual(["The call itself: $50.00 charged", "The 15 minutes added during the call: $15.00 of membership time used"]);
  });

  it("the label of a part paid with member time is still English (piece 4c), in a sentence that waits and in one that is translated", () => {
    const part = { said: "The 10 minutes of member time", english: "The 10 minutes of member time" };
    expect(sureAnswerLine(part, "full", null, 1550, german)).toBe("The 10 minutes of member time: no refund ($15.50 is charged).");
    expect(sureAfterLine(part, "nothing", 5000, german)).toBe("Volle Rückerstattung von $50.00: The 10 minutes of member time");
  });

  it("the stand-in for a missing name: the reader's inside a translated sentence, English inside one that waits, the reader's where it is drawn alone", () => {
    const words = requestWords(input({ said: german, names: nobody, role: "customer", deciding: false }, { status: "answered", decidedAt: ASKED, decidedAs: "host", message: "Sorry." }));
    // Translated: "der Kunde" would be wrong here only because the sentence is said to the customer; the host reads the one below.
    expect(said(requestWords(input({ said: german, names: nobody })).asked)).toBe(`Für das Gespräch vom <${CALL.toISOString()}> bat der Kunde um eine Rückerstattung. Grund: Connection issue.`);
    expect(said(words.decided?.head)).toBe(`Am <${ASKED.toISOString()}> antwortete die Gastgeberin:`);
    // These wait: English through and through.
    expect(words.message).toBe('Message from the host: "Sorry."');
    expect(requestWords(input({ said: german, names: nobody })).answer?.messageLabel).toBe("Message to the customer (optional)");
    expect(said(requestWords(input({ said: german, names: nobody, role: "customer", deciding: false })).standing?.words)).toBe(
      `Waiting for the host's answer. Nothing is taken from your card before <${BY.toISOString()}> unless the host answers sooner. If there is no answer by then, the charge is taken in full; the host can still refund you afterwards.`,
    );
    expect(said(askWords(nobody, BY, false, german).intro)).toBe(`If something went wrong on this call, you can ask the host for a refund until <${BY.toISOString()}>. the host decides.`);
    expect(sureDecline(nobody.customer, german)).toBe("the customer is told that there is no refund. An answer cannot be changed afterwards.");
    // The form to give back, with no name handed in at all.
    const payment = { kind: "card", status: "charged", chargedCents: 4000, refundedCents: 500, transferStatus: "due", disputeOpen: false } as unknown as Payment;
    expect(giveBackWords({ payment, role: "host", monthFrozen: false, said: german }).form?.messageLabel).toBe("Message to the customer (optional)");
    const done: RefundSaid = { ...german, refund: translated(REFUND_WORDS, { messageTo: [REFUND_WORDS.messageTo, "Nachricht an {customer} (freiwillig)"] }) };
    expect(giveBackWords({ payment, role: "host", monthFrozen: false, said: done }).form?.messageLabel).toBe("Nachricht an der Kunde (freiwillig)");
    expect(giveBackWords({ payment, role: "host", customer: "Dana", monthFrozen: false, said: done }).form?.messageLabel).toBe("Nachricht an Dana (freiwillig)");
  });

  it("the connection record: a row's label is drawn alone, a sentence about a connection follows its own translation", () => {
    const silent = { excellent: 0, good: 0, poor: 0, lost: 0, reported: 0, unknown: 1800 };
    const summary: QualitySummary = { callSeconds: 1800, anyNotes: true, host: { connections: [{ from: "2026-11-20T17:00:00.000Z", until: "2026-11-20T17:10:00.000Z", ended: null }], ownBrowser: silent, otherBrowser: silent }, customer: { connections: [], ownBrowser: silent, otherBrowser: silent }, server: { any: true, host: silent, customer: silent } };
    const record = recordWords(summary, nobody, german);
    expect(record.rows.map((row) => row.label)).toEqual(["die Gastgeberin", "der Kunde"]);
    expect(said(record.connections[0])).toBe("die Gastgeberin: bis <2026-11-20T17:10:00.000Z> verbunden, seit <2026-11-20T17:00:00.000Z>.");
    expect(said(record.connections[1])).toBe("the customer: the video service recorded no connection inside the call's time.");
  });

  it("in English, and on a test server that marks what waits, nothing changes: the label is the English one inside its sentence's marks", () => {
    expect(sureAnswerLine({ said: "The call itself", english: "The call itself" }, "full", null, 1550)).toBe(sureAnswerLine("The call itself", "full", null, 1550));
    expect(sureDecline({ said: "the customer", english: "the customer" })).toBe(sureDecline("the customer"));
    const marked: RefundSaid = { ...ENGLISH_REFUND, language: "de", refund: translated(REFUND_WORDS, {}, true), terms: translated(REFUND_TERMS, {}, true) };
    expect(label(null, marked)).toEqual({ said: "‹The call itself›", english: "The call itself" });
    expect(sureAnswerLine(label(null, marked), "full", null, null, marked)).toBe("‹The call itself: no refund.›");
  });
});

