import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { translated } from "@/lib/home/translated";
import { AREAS } from "@/words/areas";
import { acceptSureParts, HOST_REQUEST_TERMS } from "./host-request-terms";

const T = HOST_REQUEST_TERMS;
const AT = "2026-12-28T18:00:00.000Z";
const call = { minutes: 30, startsAt: AT, price: "$40.00" as string | null, per15: null as string | null };

// A made-up translation, only to show that the moment and the price go where another language puts them. No translation file is read.
const GERMAN = translated(HOST_REQUEST_TERMS, {
  acceptSure: [T.acceptSure, "Für {price} am <when></when> ein Gespräch von {minutes, plural, one {# Minute} other {# Minuten}} annehmen?"],
});

describe("the question a host is asked before she accepts a request (plans/171, part 3, piece 3o)", () => {
  it("each sentence reads in English as the question was asked before", () => {
    expect(HOST_REQUEST_TERMS).toEqual({
      acceptSure: "Accept a {minutes, plural, one {#-minute} other {#-minute}} call on <when></when> for {price}?",
      acceptSureFree: "Accept a {minutes, plural, one {#-minute} other {#-minute}} call on <when></when>, for free?",
      acceptSurePayAfter: "Accept a call with no fixed length on <when></when>, at {per15} per 15 minutes?",
    });
  });

  it("in parts, with the call's time for the phone to write: the words a host read before, to the letter", () => {
    expect(acceptSureParts(T, call, "en")).toEqual(["Accept a 30-minute call on ", { time: AT }, " for $40.00?"]);
    expect(acceptSureParts(T, { ...call, minutes: 1 }, "en")).toEqual(["Accept a 1-minute call on ", { time: AT }, " for $40.00?"]);
    // A price with member time in it (part 4) goes in as it is written.
    expect(acceptSureParts(T, { ...call, minutes: 10, price: "10 min member time + $3.33" }, "en")).toEqual(["Accept a 10-minute call on ", { time: AT }, " for 10 min member time + $3.33?"]);
    // Nothing to pay: a sentence of its own, chosen by the amount and never by a word.
    expect(acceptSureParts(T, { ...call, price: null }, "en")).toEqual(["Accept a 30-minute call on ", { time: AT }, ", for free?"]);
    // A call now with no length (plans/85): no length and no total are named.
    expect(acceptSureParts(T, { ...call, per15: "$20.00" }, "en")).toEqual(["Accept a call with no fixed length on ", { time: AT }, ", at $20.00 per 15 minutes?"]);
  });

  it("another language puts the price and the moment in its own order", () => {
    expect(acceptSureParts(GERMAN, call, "de")).toEqual(["Für $40.00 am ", { time: AT }, " ein Gespräch von 30 Minuten annehmen?"]);
    // A sentence nobody has translated is asked in English, whole.
    expect(acceptSureParts(GERMAN, { ...call, price: null }, "de")).toEqual(["Accept a 30-minute call on ", { time: AT }, ", for free?"]);
  });

  it("is an area of its own whose name ends in -terms, said by the server only", () => {
    expect(AREAS["host-request-terms"]).toBe(HOST_REQUEST_TERMS);
    for (const [name, words] of Object.entries(HOST_REQUEST_TERMS)) expect(typeof words, name).toBe("string");
    // The phone apps are sent the finished question: they do not carry the area.
    expect(readFileSync("mobile/src/lib/words.ts", "utf8")).not.toContain("host-request-terms");
    // Its two buttons stand where they were written first.
    expect([AREAS["more-time"].accept, AREAS.app.notNow]).toEqual(["Accept", "Not now"]);
  });
});
