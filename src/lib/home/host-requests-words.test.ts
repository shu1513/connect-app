import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOST_NOTE_WORDS } from "@/lib/booking/host-note";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { AREAS, type Area } from "@/words/areas";
import { APP_NAME } from "./app-name";
import { amountCut, callsBeforeParts, HOST_REQUESTS_WORDS, hostWroteSaid, requestLineSaid, requestNoLengthSaid, requestsTitleSaid } from "./host-requests-words";
import { callsBeforeWords } from "./rules";
import { say } from "./say";
import { sentenceParts } from "./sentence-parts";
import { sentencesOf, translated } from "./translated";

const W = HOST_REQUESTS_WORDS;
const DAY = "2026-11-16T18:00:00.000Z";

// A made-up translation, only to show that the blanks and the moment go where another language puts them. No translation file is read.
const GERMAN = translated(HOST_REQUESTS_WORDS, {
  title: [W.title, "({count}) Anfragen für Gespräche"],
  line: [W.line, "{price} für {minutes, plural, one {# Minute} other {# Minuten}}"],
  lineNoLength: [W.lineNoLength, "{per15} je 15 Minuten, ohne feste Länge"],
  named: [W.named, "{about}: <b>{name}</b>"],
  answerBy: [W.answerBy, "<when></when> ist die Frist"],
  callsBefore: [W.callsBefore, "Zuletzt am <when></when>, {calls, plural, one {# Gespräch bisher} other {# Gespräche bisher}}"],
  wrote: [W.wrote, "„{text}“, schrieb {host}"],
});

describe('"Requests for calls" as sentences (plans/171, part 3, piece 3o)', () => {
  it("each sentence reads in English as the list said it before", () => {
    expect(HOST_REQUESTS_WORDS).toEqual({
      title: "Requests for calls ({count})",
      empty: "Nothing is waiting for your answer.",
      many: "{people, plural, one {# person asked for this time. Choose one.} other {# people asked for this time. Choose one.}}",
      named: "<b>{name}</b>, {about}",
      line: "{minutes, plural, one {# minute} other {# minutes}}, {price}",
      lineFree: "{minutes, plural, one {# minute} other {# minutes}}, free",
      lineNoLength: "no fixed length, {per15} per 15 minutes",
      answerBy: "Answer by <when></when>",
      taken: "You are no longer free at this time.",
      nowElsewhere: 'A request for a call right now is answered in the box that pops up while "Available now" is on.',
      ratingNew: "Rating: New",
      idConfirmed: "ID confirmed",
      myMember: "My member",
      firstCall: "First call with me",
      callsBefore: "{calls, plural, one {# call before, on} other {# calls before, the last on}} <when></when>",
      theirNote: "Their note",
      declineSure: "Decline {name}'s request?",
      toAcceptCall: "To accept this call:",
      accepted: "Accepted. The call is booked.",
      declined: "Declined. The customer has been told.",
      proposeSend: "Propose this time",
      proposed: "Proposed. Their request for the old time has ended, and they were told about the time you are keeping for them.",
      proposeNotSent: "{app} could not tell whether that was sent. Check your connection and load this page again: if the request is still here, nothing was proposed, and you can propose the time again.",
      noteAdd: "Add a note",
      noteBox: "Add a note (optional)",
      noteField: "Note",
      wrote: "{host} wrote: “{text}”",
      noteHint: "My private notes. Only I can see them.",
      noteNotSaved: "Nothing was saved. What you typed is still in the box.",
      noteShowStored: "Show the note as it is stored now",
    });
  });

  it("filled in, each is what a host read before, to the letter", () => {
    expect(requestsTitleSaid(W, 3, "en")).toBe("Requests for calls (3)");
    expect(requestsTitleSaid(W, 0, "en")).toBe("Requests for calls (0)");
    expect(say(W.many, { people: 2 }, "en")).toBe("2 people asked for this time. Choose one.");
    expect(requestLineSaid(W, 30, "$40.00", "en")).toBe("30 minutes, $40.00");
    // A price with member time in it (part 4) goes in as it is written.
    expect(requestLineSaid(W, 10, "10 min member time + $3.33", "en")).toBe("10 minutes, 10 min member time + $3.33");
    // A request with nothing to pay has a sentence of its own: nothing looks at a word to know which one it is.
    expect(requestLineSaid(W, 30, null, "en")).toBe("30 minutes, free");
    // A call asked for right now that has no length (plans/85): the line this list and Home said before, now a sentence of the list's own.
    expect(requestNoLengthSaid(W, "$20.00", "en")).toBe("no fixed length, $20.00 per 15 minutes");
    expect(requestNoLengthSaid(GERMAN, "$20.00", "de")).toBe("$20.00 je 15 Minuten, ohne feste Länge");
    expect(say(W.declineSure, { name: "Sam Reed" }, "en")).toBe("Decline Sam Reed's request?");
    expect(say(W.proposeNotSent, { app: APP_NAME }, "en")).toBe(`${APP_NAME} could not tell whether that was sent. Check your connection and load this page again: if the request is still here, nothing was proposed, and you can propose the time again.`);
    expect(hostWroteSaid(W, "Hanna", "I was away.", "en")).toBe("Hanna wrote: “I was away.”");
  });

  it("a row of the website's list: the name, stressed, a comma, and the line", () => {
    expect(sentenceParts(W.named, { name: "Sam", about: "30 minutes, $40.00" }, {}, "en")).toEqual([{ bold: "Sam" }, ", 30 minutes, $40.00"]);
    expect(sentenceParts(GERMAN.named, { name: "Sam", about: "30 Minuten" }, {}, "de")).toEqual(["30 Minuten: ", { bold: "Sam" }]);
  });

  it("how often the two have talked: the words as before, and the day for the reader's device to write", () => {
    // The words the rows that are not moved yet still write by hand (src/lib/home/rules.ts): the two can never differ.
    for (const calls of [1, 2, 14]) expect(callsBeforeParts(W, calls, DAY, "en")).toEqual([`${callsBeforeWords(calls)} `, { time: DAY }]);
    expect(callsBeforeParts(W, 1, DAY, "en")).toEqual(["1 call before, on ", { time: DAY }]);
    expect(callsBeforeParts(W, 3, DAY, "en")).toEqual(["3 calls before, the last on ", { time: DAY }]);
    expect(W.firstCall).toBe(callsBeforeWords(0));
  });

  it("another language puts the count, the moment and the names in its own order", () => {
    expect(requestsTitleSaid(GERMAN, 3, "de")).toBe("(3) Anfragen für Gespräche");
    expect(requestLineSaid(GERMAN, 1, "40,00 $", "de")).toBe("40,00 $ für 1 Minute");
    expect(requestLineSaid(GERMAN, 30, "40,00 $", "de")).toBe("40,00 $ für 30 Minuten");
    expect(sentenceParts(GERMAN.answerBy, {}, { when: DAY }, "de")).toEqual([{ time: DAY }, " ist die Frist"]);
    expect(callsBeforeParts(GERMAN, 1, DAY, "de")).toEqual(["Zuletzt am ", { time: DAY }, ", 1 Gespräch bisher"]);
    expect(callsBeforeParts(GERMAN, 4, DAY, "de")).toEqual(["Zuletzt am ", { time: DAY }, ", 4 Gespräche bisher"]);
    expect(hostWroteSaid(GERMAN, "Hanna", "Ich war weg.", "de")).toBe("„Ich war weg.“, schrieb Hanna");
    // A sentence nobody has translated is said in English, whole.
    expect(GERMAN.taken).toBe(W.taken);
  });

  it("is a listed area of sentences only, and a sentence stands once", () => {
    expect(AREAS["host-requests"]).toBe(HOST_REQUESTS_WORDS);
    for (const [name, words] of Object.entries(HOST_REQUESTS_WORDS)) expect(typeof words, name).toBe("string");
    const others = (Object.keys(AREAS) as Area[]).filter((area) => area !== "host-requests");
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    expect(sentencesOf(HOST_REQUESTS_WORDS).map((one) => one.english).filter((english) => elsewhere.has(english))).toEqual([]);
    // The words it shares stand where they were written first.
    expect([AREAS["more-time"].accept, AREAS["more-time"].decline, AREAS.app.notNow, AREAS.notify.cancel, AREAS.notify.nowSaved, AREAS.account.save, AREAS["move-call"].button, AREAS.statement.back, AREAS.home.minutes]).toEqual([
      "Accept",
      "Decline",
      "Not now",
      "Cancel",
      "Saved.",
      "Save",
      "Propose another time",
      "← Hosting",
      "{minutes, plural, one {# minute} other {# minutes}}",
    ]);
  });

  it("the English forms kept for screens that are not moved yet are these sentences, said in English", () => {
    expect(WAITING_WORDS.newCustomer).toBe("Rating: New");
    expect(WAITING_WORDS.idConfirmed).toBe("ID confirmed");
    expect(WAITING_WORDS.declineSure("Sam")).toBe("Decline Sam's request?");
    expect(WAITING_WORDS.noteTitle("Anna")).toBe("My notes with Anna");
    expect([WAITING_WORDS.noteHint, WAITING_WORDS.noteSave, WAITING_WORDS.noteSaved, WAITING_WORDS.noteNotSaved]).toEqual(["My private notes. Only I can see them.", "Save", "Saved.", "Nothing was saved. What you typed is still in the box."]);
    expect(WAITING_WORDS.proposed).toBe(W.proposed);
    expect([HOST_NOTE_WORDS.add, HOST_NOTE_WORDS.box, HOST_NOTE_WORDS.field, HOST_NOTE_WORDS.report]).toEqual(["Add a note", "Add a note (optional)", "Note", "Report"]);
    expect(HOST_NOTE_WORDS.tooLong).toBe("A note can have up to 300 characters.");
  });
});

describe("the amount of money in a request's line, in green (the founder, 29 December 2026)", () => {
  it("is cut out of the line where the line names it", () => {
    expect(amountCut("30 minutes, $40.00", "$40.00")).toEqual(["30 minutes, ", "$40.00", ""]);
    expect(amountCut("no fixed length, $20.00 per 15 minutes", "$20.00")).toEqual(["no fixed length, ", "$20.00", " per 15 minutes"]);
    expect(amountCut("30 Minuten, 40,00 $", "40,00 $")).toEqual(["30 Minuten, ", "40,00 $", ""]);
  });

  it("leaves the line as it is where there is no amount, or the line does not name it", () => {
    expect(amountCut("30 minutes, free", null)).toBeNull();
    expect(amountCut("30 minutes, free", "")).toBeNull();
    expect(amountCut("30 minutes, $40.00", undefined)).toBeNull();
    expect(amountCut("30 minutes, $40.00", "$45.00")).toBeNull();
  });

  it("the website draws it in green, with the short line over the button that stands in the place of Accept", () => {
    const list = readFileSync(new URL("../../app/host/requests/request-list.tsx", import.meta.url), "utf8");
    expect(list).toContain('<span className="font-bold text-green-700" data-request-amount>');
    expect(list).toContain("{setUpFirst && <p data-to-accept>{said.own.toAcceptCall}</p>}");
    // The line stands only where that button does: not where a call of hers took the time, and not where she can accept.
    expect(list).toContain("const setUpFirst = !timeTaken.has(booking.id) && !canAccept(booking) && needs.button !== null;");
    const button = readFileSync(new URL("../../components/accept-setup.tsx", import.meta.url), "utf8");
    expect(button).not.toContain("bg-blue-600");
    expect(button).toContain("bg-green-700");
  });

  it("the phone app does the same", () => {
    const app = readFileSync(new URL("../../../mobile/src/requests/list.tsx", import.meta.url), "utf8");
    expect(app).toContain("{request.answer.setup ? <Words>{said.toAcceptCall}</Words> : null}");
    expect(app).toContain("<AcceptSetup setup={request.answer.setup} good ");
    // Only the amount the server names: never the word of a request with nothing to pay.
    expect(app).toContain("amount={request.amount} />");
  });
});
