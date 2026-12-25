import { isRefund, isRefundAsked, isRefundLook, isRefundStep, partialOver, refundRowBy, refundRowCall } from "./refund-rules";

const ID = "157202f9-5fd5-49e8-a4b7-e80af19ab4e8";
const PAYMENT = "2c0b7a52-9a55-4c0e-8f1f-3a3d5f6b7c81";
const FORM = "7f3d2a10-1b2c-4d3e-9f4a-5b6c7d8e9f01";

const record = {
  title: "Call connection",
  about: { label: "About this record", lines: ["Approximate times."] },
  unknown: null,
  source: null,
  gradesTitle: "Connection quality",
  columns: ["Excellent", "Good", "Poor", "Lost", "Unknown"],
  rows: [
    { label: "Maya", cells: ["29:00", "—", "1:00", "—", "—"] },
    { label: "Sam", cells: ["30:00", "—", "—", "—", "—"] },
  ],
  connections: [["Maya: connected from ", { time: "2026-11-20T17:00:00.000Z" }, " until ", { time: "2026-11-20T17:30:00.000Z" }, "."]],
};
const charge = { legend: "The call itself: $20.00 by the call's record", full: "No refund", less: "Partial refund:", lessField: "Partial refund, in US dollars", lessHint: "US dollars", nothing: "Full refund", lessMostCents: 1950, lessOver: 'A partial refund can be $19.50 at most. For more, choose "Full refund".' };
const giveBack = { label: "Refund to the customer (US dollars, up to $40.00)", messageLabel: "Message to the customer (optional)", messageMax: 300, button: "Refund", hint: "You can refund until your share is sent to you.", requestId: FORM };
const payment = { paymentId: PAYMENT, title: "Payment", moment: "after", charge: null, giveBack, collected: null };
const request = {
  title: "Refund request",
  asked: ["Dana asked for a refund on ", { time: "2026-11-20T18:00:00.000Z" }, ". Reason: Connection issue."],
  note: '"It froze."',
  decided: null,
  message: null,
  standing: null,
  record,
  recordGone: null,
  answer: null,
  decline: { intro: "The money for this call has been taken.", messageLabel: "Message to the customer (optional)", messageMax: 300, button: "No refund" },
};
const host = { id: ID, role: "host", ask: null, request, payments: [payment], givenBack: [], notConfirmed: "We could not confirm what happened.", refundNotKnown: "The refund was asked for.", lookAgain: "Look again" };
const customer = {
  ...host,
  role: "customer",
  request: null,
  payments: [],
  ask: {
    title: "Ask for a refund",
    intro: ["You can ask Maya for a refund until ", { time: "2026-11-21T17:00:00.000Z" }, "."],
    reasons: [
      { reason: "connection", label: "Connection issue", noteLabel: "What went wrong? (optional)", record: true },
      { reason: "other", label: "Something else", noteLabel: "What went wrong?", record: false },
    ],
    noteMax: 300,
    send: "Ask for a refund",
    no: "Do not ask",
  },
};
const before = { ...host, request: { ...request, decline: null, answer: { intro: ["The money has not been taken yet."], messageLabel: "Message to the customer (optional)", messageMax: 300, send: "Send answer", small: "An answer cannot be changed afterwards." } }, payments: [{ ...payment, moment: "before", charge, giveBack: null }] };

const afterBox = {
  intro: "You can collect this call's money once you have answered.",
  charges: [{ paymentId: PAYMENT, legend: "The call itself: $40.00 charged", full: "No refund", less: "Partial refund:", lessField: "Partial refund, in US dollars", nothing: "Full refund", lessMostCents: 3999, lessOver: 'A partial refund can be $39.99 at most. For more, choose "Full refund".', requestId: FORM }],
  messageLabel: "Message to Dana (optional)",
  messageMax: 300,
  send: "Send answer",
  small: "A refund cannot be taken back afterwards.",
};

describe("the one answer box after the money was taken", () => {
  it("is taken whole, beside what an app from before it reads; a server from before it sends none", () => {
    expect(isRefund({ ...host, request: { ...request, after: afterBox } })).toBe(true);
    expect(isRefund({ ...host, request: { ...request, after: null } })).toBe(true);
    expect(isRefund(host)).toBe(true);
    expect(isRefund({ ...host, payments: [{ ...payment, giveBack: { ...giveBack, open: "Refund" } }] })).toBe(true);
  });
  it("is refused with a part missing, with no payment, beside the answer of before, or for the customer", () => {
    for (const key of ["intro", "messageLabel", "messageMax", "send", "small"]) expect(isRefund({ ...host, request: { ...request, after: { ...afterBox, [key]: undefined } } })).toBe(false);
    for (const key of ["paymentId", "requestId", "legend", "full", "less", "lessField", "nothing", "lessMostCents", "lessOver"]) expect(isRefund({ ...host, request: { ...request, after: { ...afterBox, charges: [{ ...afterBox.charges[0], [key]: undefined }] } } })).toBe(false);
    expect(isRefund({ ...host, request: { ...request, after: { ...afterBox, charges: [] } } })).toBe(false);
    expect(isRefund({ ...before, request: { ...before.request, after: afterBox } })).toBe(false);
    expect(isRefund({ ...host, role: "customer", payments: [], request: { ...request, decline: null, after: afterBox } })).toBe(false);
    expect(isRefund({ ...host, payments: [{ ...payment, giveBack: { ...giveBack, open: "" } }] })).toBe(false);
  });
});

describe("what a call's results say about a refund", () => {
  it("a whole answer is taken: the host's after the money was taken, before it, and the customer's", () => {
    expect(isRefund(host)).toBe(true);
    expect(isRefund(before)).toBe(true);
    expect(isRefund(customer)).toBe(true);
    expect(isRefund({ ...host, request: null, payments: [{ ...payment, giveBack: null, collected: "The host has already been paid for this call." }] })).toBe(true);
    expect(isRefund({ ...customer, ask: null })).toBe(true);
  });

  it("the two moments are never mixed: what to charge only before the money is taken, what to give back only after", () => {
    expect(isRefund({ ...host, payments: [{ ...payment, moment: "before" }] })).toBe(false);
    expect(isRefund({ ...host, payments: [{ ...payment, moment: null }] })).toBe(false);
    expect(isRefund({ ...before, payments: [{ ...payment, moment: "after", charge, giveBack: null }] })).toBe(false);
    expect(isRefund({ ...before, payments: [{ ...payment, moment: "before", charge }] })).toBe(false);
    // What to charge without an answer to send it with, and an answer with nothing to charge.
    expect(isRefund({ ...host, payments: [{ ...payment, moment: "before", charge, giveBack: null }] })).toBe(false);
    expect(isRefund({ ...before, payments: [] })).toBe(false);
    // Both ways to answer at once.
    expect(isRefund({ ...before, request: { ...before.request, decline: request.decline } })).toBe(false);
  });

  it("after collection there is a sentence and no way to give back", () => {
    expect(isRefund({ ...host, payments: [{ ...payment, collected: "The host has already been paid for this call." }] })).toBe(false);
    expect(isRefund({ ...host, payments: [{ ...payment, moment: "before", giveBack: null, collected: "The host has already been paid for this call." }] })).toBe(false);
  });

  it("asking is the customer's and deciding the host's, never the other way round", () => {
    expect(isRefund({ ...customer, role: "host" })).toBe(false);
    expect(isRefund({ ...customer, request })).toBe(false);
    expect(isRefund({ ...host, role: "customer" })).toBe(false);
    expect(isRefund({ ...host, role: "customer", payments: [] })).toBe(false);
    expect(isRefund({ ...host, role: "customer", payments: [], request: { ...request, decline: null } })).toBe(true);
  });

  it("an answer with a part missing is not shown", () => {
    expect(isRefund(null)).toBe(false);
    expect(isRefund({ ...host, id: "nothing" })).toBe(false);
    expect(isRefund({ ...host, refundNotKnown: "" })).toBe(false);
    expect(isRefund({ ...host, lookAgain: undefined })).toBe(false);
    expect(isRefund({ ...host, payments: [{ ...payment, giveBack: { ...giveBack, requestId: "one" } }] })).toBe(false);
    expect(isRefund({ ...host, payments: [{ ...payment, giveBack: { ...giveBack, label: "" } }] })).toBe(false);
    expect(isRefund({ ...host, request: { ...request, asked: [] } })).toBe(false);
    expect(isRefund({ ...host, request: { ...request, record: { ...record, rows: [{ label: "Maya", cells: ["29:00"] }] } } })).toBe(false);
    // Rows, or the sentence that there are none: never both, never neither. The rows may be the devices' own, and then it is said.
    expect(isRefund({ ...host, request: { ...request, record: { ...record, rows: [] } } })).toBe(false);
    expect(isRefund({ ...host, request: { ...request, record: { ...record, unknown: "No connection reports; quality unknown." } } })).toBe(false);
    expect(isRefund({ ...host, request: { ...request, record: { ...record, unknown: "No connection reports; quality unknown.", rows: [] } } })).toBe(true);
    expect(isRefund({ ...host, request: { ...request, record: { ...record, source: "Reported by the two devices." } } })).toBe(true);
    expect(isRefund({ ...host, request: { ...request, record: { ...record, connections: [[]] } } })).toBe(false);
    expect(isRefund({ ...customer, ask: { ...customer.ask, reasons: [{ reason: "price", label: "Too dear", noteLabel: "Why?", record: false }] } })).toBe(false);
    expect(isRefund({ ...host, givenBack: [""] })).toBe(false);
  });
});

describe("the connection record before asking", () => {
  it("needs the record and the mark of what was seen", () => {
    expect(isRefundLook({ record, seen: "0123456789abcdef01234567" })).toBe(true);
    expect(isRefundLook({ record, seen: "" })).toBe(false);
    expect(isRefundLook({ record: { ...record, rows: [] }, seen: "0123456789abcdef01234567" })).toBe(false);
  });
});

describe("what became of a step", () => {
  it("asking: sent, or nothing sent because the record changed", () => {
    expect(isRefundAsked({ state: "sent", notice: "Your request was sent." })).toBe(true);
    expect(isRefundAsked({ state: "changed", notice: "The connection record changed." })).toBe(true);
    expect(isRefundAsked({ state: "refunded", notice: "Done." })).toBe(false);
    expect(isRefundAsked({ state: "sent", notice: "" })).toBe(false);
  });

  it("a step about money: the question to ask once more, or what the record says, never both and never neither", () => {
    const ask = { title: "Refund?", words: "Refund $12.50 to the customer?", yes: "Refund", no: "Not yet" };
    expect(isRefundStep({ ask, notice: null })).toBe(true);
    expect(isRefundStep({ ask: null, notice: "The refund of $12.50 was sent to the customer." })).toBe(true);
    expect(isRefundStep({ ask, notice: "The refund of $12.50 was sent to the customer." })).toBe(false);
    expect(isRefundStep({ ask: null, notice: null })).toBe(false);
    expect(isRefundStep({ ask: { ...ask, words: "" }, notice: null })).toBe(false);
    expect(isRefundStep({})).toBe(false);
  });
});

describe("the red line under a partial refund", () => {
  it("is there only when she typed more than it can be", () => {
    expect(partialOver("19.50", 1950)).toBe(false);
    expect(partialOver("19.51", 1950)).toBe(true);
    expect(partialOver("20", 1950)).toBe(true);
    // A phone whose number pad has a comma: read as the decimal point, as the server reads it.
    expect(partialOver("19,51", 1950)).toBe(true);
    expect(partialOver("19,5", 1950)).toBe(false);
  });

  it("says nothing while nothing is typed, for something that is no amount, or to a server from before it", () => {
    expect(partialOver("", 1950)).toBe(false);
    expect(partialOver("  ", 1950)).toBe(false);
    expect(partialOver("a lot", 1950)).toBe(false);
    expect(partialOver("25", undefined)).toBe(false);
  });

  it("a charge too small for any partial refund: every amount is too much", () => {
    expect(partialOver("0.10", -10)).toBe(true);
  });
});

describe('the row "Sam asked for a refund" on a host\'s home screen (plans/171, part 4, piece 4f)', () => {
  const day = (iso: string) => `day(${iso.slice(0, 10)})`;
  const time = (iso: string) => `time(${iso.slice(0, 16)})`;
  const row = { callAt: "2026-12-24T17:00:00.000Z", call: " call", answerBy: { words: "Answer by ", at: "2026-12-25T19:02:00.000Z" } };

  it("from a server that sends only the halves: the day and then the word, the words and then the time, as before", () => {
    expect(refundRowCall(row, day)).toBe("day(2026-12-24) call");
    expect(refundRowBy(row, time)).toBe("Answer by time(2026-12-25T19:02)");
    expect(refundRowBy({ answerBy: null }, time)).toBe("");
  });

  it("the server's whole sentence is drawn, with the day and the time where the reader's language puts them", () => {
    const whole = { ...row, callSaid: ["Gespräch vom ", { time: row.callAt }], answerBy: { ...row.answerBy, said: ["Bis ", { time: row.answerBy.at }, " antworten"] } };
    expect(refundRowCall(whole, day)).toBe("Gespräch vom day(2026-12-24)");
    expect(refundRowBy(whole, time)).toBe("Bis time(2026-12-25T19:02) antworten");
    // In English the two read as the halves always did.
    const english = { ...row, callSaid: [{ time: row.callAt }, " call"], answerBy: { ...row.answerBy, said: ["Answer by ", { time: row.answerBy.at }] } };
    expect(refundRowCall(english, day)).toBe(refundRowCall(row, day));
    expect(refundRowBy(english, time)).toBe(refundRowBy(row, time));
  });

  it("a sentence that is not whole is not drawn: the halves are", () => {
    expect(refundRowCall({ ...row, callSaid: [] }, day)).toBe("day(2026-12-24) call");
    expect(refundRowCall({ ...row, callSaid: [{ time: "one day" }] as never }, day)).toBe("day(2026-12-24) call");
    expect(refundRowBy({ answerBy: { ...row.answerBy, said: "soon" as never } }, time)).toBe("Answer by time(2026-12-25T19:02)");
  });
});
