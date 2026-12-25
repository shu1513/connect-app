import { describe, expect, it } from "vitest";
import { answeredByItself, autoFacts, autoNotice, readAutoAnswer, spanWords, whenWords, type AutoAnswer } from "./words";
import { APP_NAME } from "@/lib/home/app-name";
import { REFUND_TERMS } from "@/lib/home/refund-words";
import { translated } from "@/lib/home/translated";
import { ENGLISH_REFUND, type RefundSaid } from "@/lib/refunds/said";

const saved: AutoAnswer = {
  record: { togetherSeconds: 300, knownSeconds: 295, badSeconds: 120, periods: [{ from: 120, until: 240 }], hostGrades: ["poor"], customerGrades: ["good"] },
  bookedSeconds: 1800,
  endedNow: { by: "customer", afterSeconds: 300 },
};
const names = { host: "Tom", customer: "Maria" };

describe("the words of an answer the app gave by itself", () => {
  it("a length of time in plain words", () => {
    expect(spanWords(45)).toBe("45 seconds");
    expect(spanWords(1)).toBe("1 second");
    expect(spanWords(60)).toBe("1 minute");
    expect(spanWords(300)).toBe("5 minutes");
    expect(spanWords(130)).toBe("2 minutes and 10 seconds");
  });

  it("when the bad time was", () => {
    expect(whenWords([{ from: 120, until: 240 }])).toBe("from minute 2 to minute 4");
    expect(whenWords([{ from: 170, until: 190 }])).toBe("around minute 3");
    expect(whenWords([{ from: 0, until: 20 }])).toBe("right at the start");
    expect(whenWords([{ from: 120, until: 240 }, { from: 600, until: 720 }])).toBe("from minute 2 to minute 4 and from minute 10 to minute 12");
    const many = [0, 5, 10, 15, 20, 25].map((minute) => ({ from: minute * 60, until: (minute + 2) * 60 }));
    expect(whenWords(many)).toBe("from the start to minute 2, from minute 5 to minute 7, from minute 10 to minute 12 and at 3 other times");
  });

  it("to the customer: decided, by the app itself, the reason, the record, where it is from, how to have a person look", () => {
    expect(autoNotice({ role: "customer", names, saved, membership: false, writeTo: "help@example.test" })).toEqual([
      `You will not be charged for this call. ${APP_NAME}'s app decided this by itself, from the video service's record.`,
      "Reason: Tom's connection was bad for a large part of the call.",
      "The record: you were in the call together for 5 minutes. For 2 minutes of that, from minute 2 to minute 4, Tom's connection was poor while yours was good.",
      "You ended the call before the booked 30 minutes were over. Because of Tom's connection you are not charged for the rest either.",
      "These grades were given by the video service itself during the call. They did not come from either person's phone or browser.",
      `If you think something about this is wrong, write to help@example.test. A person at ${APP_NAME} will look at it.`,
    ]);
  });

  it("to the host: the same record in his words, 14 days to write, and the way to test his connection", () => {
    expect(autoNotice({ role: "host", names, saved, membership: false, writeTo: "help@example.test" })).toEqual([
      `Maria asked for a refund because of the connection, and ${APP_NAME}'s app has decided by itself, from the video service's record, that this call is not charged.`,
      "Reason: your connection was bad for a large part of the call.",
      "The record: you were in the call together for 5 minutes. For 2 minutes of that, from minute 2 to minute 4, your connection was poor while Maria's was good.",
      "Maria ended the call after 5 minutes. It was booked for 30 minutes.",
      "These grades were given by the video service itself during the call. They did not come from either person's phone or browser.",
      `If you think this is wrong, write to help@example.test within 14 days and tell us why. A person at ${APP_NAME} will look at the record and answer you.`,
      'You can test your connection before your next call on the page "Test my connection".',
    ]);
  });

  it("a member's call speaks of membership time, and a call that ran to its end says nothing about ending", () => {
    const whole = { ...saved, endedNow: null };
    const lines = autoNotice({ role: "customer", names, saved: whole, membership: true, writeTo: "help@example.test" });
    expect(lines[0]).toBe(`No membership time is used for this call. ${APP_NAME}'s app decided this by itself, from the video service's record.`);
    expect(lines).toHaveLength(5);
    expect(autoNotice({ role: "host", names, saved: whole, membership: false, writeTo: "x" })).toHaveLength(6);
  });

  it("when the host ended the call, the customer is told nothing about the rest: it was never hers to pay", () => {
    const byHost = { ...saved, endedNow: { by: "host" as const, afterSeconds: 300 } };
    const lines = autoNotice({ role: "customer", names, saved: byHost, membership: false, writeTo: "x" });
    expect(lines).toHaveLength(5);
    expect(lines.join(" ")).not.toContain("the rest");
    expect(autoNotice({ role: "host", names, saved: byHost, membership: false, writeTo: "x" })[3]).toBe("You ended the call after 5 minutes. It was booked for 30 minutes.");
  });

  it("a request the app answered by itself is known by who decided, also after its record is removed", () => {
    expect(answeredByItself({ status: "answered", decidedAs: "admin", decidedBy: null })).toBe(true);
    expect(answeredByItself({ status: "answered", decidedAs: "admin", decidedBy: "a-founder" })).toBe(false);
    expect(answeredByItself({ status: "answered", decidedAs: "host", decidedBy: "tom" })).toBe(false);
    expect(answeredByItself({ status: "asked", decidedAs: null, decidedBy: null })).toBe(false);
    expect(answeredByItself(null)).toBe(false);
  });

  it("more than one grade is said as it was", () => {
    const mixed = { ...saved, record: { ...saved.record, hostGrades: ["poor", "lost"] as Array<"poor" | "lost">, customerGrades: ["good", "excellent"] as Array<"good" | "excellent"> } };
    expect(autoNotice({ role: "host", names, saved: mixed, membership: false, writeTo: "x" })[2]).toContain("your connection was poor or lost while Maria's was good or excellent.");
  });

  it("the founder's line addresses nobody", () => {
    expect(autoFacts(saved)).toBe('Together for 5 minutes; both grades known for 4 minutes and 55 seconds; the host\'s connection poor for 2 minutes (from minute 2 to minute 4) while the customer\'s was good. Ended with "End call now" by the customer after 5 minutes of 30 minutes.');
  });

  it("what was saved is read back, and anything else is nothing", () => {
    expect(readAutoAnswer(JSON.stringify(saved))).toEqual(saved);
    expect(readAutoAnswer(null)).toBeNull();
    expect(readAutoAnswer("")).toBeNull();
    expect(readAutoAnswer("not json")).toBeNull();
    expect(readAutoAnswer(JSON.stringify({ record: { togetherSeconds: "5" }, bookedSeconds: 1800 }))).toBeNull();
    expect(readAutoAnswer(JSON.stringify({ ...saved, endedNow: { by: "somebody", afterSeconds: 3 } }))).toBeNull();
    expect(readAutoAnswer(JSON.stringify({ ...saved, record: { ...saved.record, hostGrades: [12] } }))).toBeNull();
    expect(readAutoAnswer(JSON.stringify({ ...saved, record: { ...saved.record, customerGrades: ["poor"] } }))).toBeNull();
  });

  it("a counted thing has its own form for one, and a record with no times says none", () => {
    const short = { ...saved, bookedSeconds: 60, endedNow: { by: "customer" as const, afterSeconds: 61 } };
    expect(autoNotice({ role: "customer", names, saved: short, membership: true, writeTo: "x" })[3]).toBe("You ended the call before the booked 1 minute was over. No membership time is used for the rest either.");
    expect(autoNotice({ role: "host", names, saved: short, membership: false, writeTo: "x" })[3]).toBe("Maria ended the call after 1 minute and 1 second. It was booked for 1 minute.");
    const untimed = { ...saved, endedNow: null, record: { ...saved.record, periods: [] } };
    expect(autoNotice({ role: "customer", names, saved: untimed, membership: false, writeTo: "x" })[2]).toBe("The record: you were in the call together for 5 minutes. For 2 minutes of that Tom's connection was poor while yours was good.");
    expect(autoNotice({ role: "host", names, saved: untimed, membership: false, writeTo: "x" })[2]).toBe("The record: you were in the call together for 5 minutes. For 2 minutes of that your connection was poor while Maria's was good.");
  });

  it("in another language each sentence is whole, in its own order, and what stands inside it follows it (a made-up translation)", () => {
    const made = {
      "auto.evidenceHostWhen": [REFUND_TERMS.auto.evidenceHostWhen, "Die Aufzeichnung: {when} war Ihre Verbindung {hostGrades}, während die von {customer} {otherGrades} war ({bad} von {together})."],
      "auto.fromTo": [REFUND_TERMS.auto.fromTo, "von Minute {from} bis Minute {until}"],
      "auto.poor": [REFUND_TERMS.auto.poor, "schlecht"],
      "auto.good": [REFUND_TERMS.auto.good, "gut"],
      "auto.testConnection": [REFUND_TERMS.auto.testConnection, "Auf der Seite „{page}“ können Sie Ihre Verbindung prüfen."],
    } as const;
    const german: RefundSaid = { ...ENGLISH_REFUND, language: "de", terms: translated(REFUND_TERMS, made), testConnection: "Meine Verbindung testen" };
    const lines = autoNotice({ role: "host", names, saved, membership: false, writeTo: "help@example.test", said: german });
    expect(lines[2]).toBe("Die Aufzeichnung: von Minute 2 bis Minute 4 war Ihre Verbindung schlecht, während die von Maria gut war (2 minutes von 5 minutes).");
    expect(lines[6]).toBe("Auf der Seite „Meine Verbindung testen“ können Sie Ihre Verbindung prüfen.");
    // A sentence that still waits is English through and through, also where a word inside it has a translation.
    expect(lines[1]).toBe("Reason: your connection was bad for a large part of the call.");
    expect(autoNotice({ role: "customer", names, saved, membership: false, writeTo: "help@example.test", said: german })[2]).toBe(
      "The record: you were in the call together for 5 minutes. For 2 minutes of that, from minute 2 to minute 4, Tom's connection was poor while yours was good.",
    );
  });

  it("a page's name and a stand-in for a missing name follow the sentence they stand in (a made-up partial translation)", () => {
    // The Hosting page's own words are translated ("Test my connection"); the sentence that names the page is "refund-terms" and still waits.
    const labelsOnly: RefundSaid = { ...ENGLISH_REFUND, language: "de", testConnection: "Meine Verbindung testen", theHost: "die Gastgeberin", theCustomer: "der Kunde" };
    const toHost = autoNotice({ role: "host", names, saved, membership: false, writeTo: "help@example.test", said: labelsOnly });
    // Never 'You can test your connection before your next call on the page "Meine Verbindung testen".'
    expect(toHost[6]).toBe('You can test your connection before your next call on the page "Test my connection".');
    // Both names are missing: each sentence takes the stand-in of its own language.
    const nobody = { host: { said: "die Gastgeberin", english: "the host" }, customer: { said: "der Kunde", english: "the customer" } };
    const made = { "auto.evidenceHostWhen": [REFUND_TERMS.auto.evidenceHostWhen, "Die Aufzeichnung: {when} war Ihre Verbindung {hostGrades}, während die von {customer} {otherGrades} war ({bad} von {together})."], "auto.reasonCustomer": [REFUND_TERMS.auto.reasonCustomer, "Grund: Die Verbindung von {host} war lange schlecht."] } as const;
    const some: RefundSaid = { ...labelsOnly, terms: translated(REFUND_TERMS, made) };
    const hers = autoNotice({ role: "host", names: nobody, saved: { ...saved, endedNow: { by: "customer", afterSeconds: 300 } }, membership: false, writeTo: "help@example.test", said: some });
    expect(hers[0]).toBe(`the customer asked for a refund because of the connection, and ${APP_NAME}'s app has decided by itself, from the video service's record, that this call is not charged.`);
    expect(hers[2]).toBe("Die Aufzeichnung: from minute 2 to minute 4 war Ihre Verbindung poor, während die von der Kunde good war (2 minutes von 5 minutes).");
    expect(hers[3]).toBe("the customer ended the call after 5 minutes. It was booked for 30 minutes.");
    const his = autoNotice({ role: "customer", names: nobody, saved: { ...saved, endedNow: { by: "customer", afterSeconds: 300 } }, membership: false, writeTo: "help@example.test", said: some });
    expect(his[1]).toBe("Grund: Die Verbindung von die Gastgeberin war lange schlecht.");
    expect(his[2]).toBe("The record: you were in the call together for 5 minutes. For 2 minutes of that, from minute 2 to minute 4, the host's connection was poor while yours was good.");
    expect(his[3]).toBe("You ended the call before the booked 30 minutes were over. Because of the host's connection you are not charged for the rest either.");
    // In English a stand-in handed over this way reads as it always did.
    const english = { host: { said: "the host", english: "the host" }, customer: { said: "the customer", english: "the customer" } };
    for (const role of ["host", "customer"] as const) expect(autoNotice({ role, names: english, saved, membership: false, writeTo: "x" })).toEqual(autoNotice({ role, names: { host: "the host", customer: "the customer" }, saved, membership: false, writeTo: "x" }));
  });
});
