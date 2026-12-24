import { describe, expect, it, vi } from "vitest";

// The money formatter lives beside code that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import type { Payment } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { COLLECTED_WORDS } from "@/lib/payments/rules";
import type { QualitySummary } from "@/lib/quality/summary";
import { askWords, giveBackWords, recordWords, REFUND_WORDS, refundLineWords, requestWords, type RequestInput } from "./refund-words";
import { APP_NAME } from "@/lib/home/app-name";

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
    expect(REFUND_WORDS.sureAfterLine("The call itself", "nothing", 5000)).toBe("The call itself: full refund of $50.00");
    expect(REFUND_WORDS.sureAfterLine("The call itself", "less", 2000)).toBe("The call itself: partial refund of $20.00");
    expect(REFUND_WORDS.sureAfterLine("The call itself", "full", 0)).toBe("The call itself: no refund");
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
    expect(words.message).toBe('Your message: "Sorry."');
    expect(words.standing).toBeNull();
    expect(said(requestWords(input({ answered: true }, { status: "declined", decidedAt: answeredAt, decidedAs: "host" })).decided?.head)).toBe(`You answered on <${answeredAt.toISOString()}>: no refund.`);
    expect(said(requestWords(input({ answered: true }, { status: "closed", decidedAt: answeredAt, decidedAs: "admin" })).decided?.head)).toBe(`${APP_NAME} closed this request on <${answeredAt.toISOString()}>.`);
  });

  it("what a person at Connect typed is on the website, and never sent to the phone app; the host's own message is", () => {
    const byConnect = { status: "declined", decidedAt: ASKED, decidedAs: "admin", message: "We looked at the record." };
    expect(requestWords(input({ answered: true }, byConnect)).message).toBe(`Message from ${APP_NAME}: "We looked at the record."`);
    expect(requestWords(input({ answered: true, app: true }, byConnect)).message).toBe(REFUND_WORDS.reasonElsewhere);
    expect(requestWords(input({ answered: true, app: true }, { ...byConnect, decidedAs: "host" })).message).toBe('Your message: "We looked at the record."');
    expect(refundLineWords(`Refund of $5.00 by ${APP_NAME}: sent`, { reason: "A typed reason.", decidedAs: "admin" })).toBe(`Refund of $5.00 by ${APP_NAME}: sent. Message: "A typed reason."`);
    expect(refundLineWords(`Refund of $5.00 by ${APP_NAME}: sent`, { reason: "A typed reason.", decidedAs: "admin" }, true)).toBe(`Refund of $5.00 by ${APP_NAME}: sent. ${REFUND_WORDS.reasonElsewhere}`);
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
    expect(REFUND_WORDS.sureGiveBack(1250, false)).toBe("Refund $12.50 to the customer? A refund cannot be taken back afterwards.");
    expect(REFUND_WORDS.sureGiveBack(1250, true)).toBe("Give $12.50 back to the member? It cannot be taken back afterwards.");
    expect(REFUND_WORDS.sureAnswerLine("The call itself", "full", null, 2000)).toBe("The call itself: no refund ($20.00 is charged).");
    expect(REFUND_WORDS.sureAnswerLine("The call itself", "full", null, null)).toBe("The call itself: no refund.");
    expect(REFUND_WORDS.sureAnswerLine("The call itself", "less", 700, 2000)).toBe("The call itself: partial refund of $13.00 ($7.00 is charged).");
    expect(REFUND_WORDS.sureAnswerLine("The call itself", "less", 700, null)).toBe("The call itself: partial refund: no more than $7.00 is charged.");
    expect(REFUND_WORDS.sureAnswerLine("The call itself", "nothing", null, 2000)).toBe("The call itself: full refund.");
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
