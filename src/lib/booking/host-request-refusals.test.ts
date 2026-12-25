import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only the sentences and the kind of refusal are tried here: the steps themselves ask the database, and the check scripts cover them.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { MORE_TIME_REFUSALS } from "@/lib/extend/refusal-words";
import { isRefusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { PART_NO_LONGER } from "@/lib/membership/part-call";
import { AREAS, type Area } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { HOST_NOTE_WORDS } from "./host-note";
import { HOST_REQUEST_REFUSALS } from "./host-request-refusals";
import { BookingError } from "./refused";
import { REQUEST_REFUSALS } from "./request-refusals";
import { LIMITS } from "./rules";

const source = (path: string) => readFileSync(path, "utf8");
const NO = HOST_REQUEST_REFUSALS;

// A made-up translation, only to show that a refusal's blanks go where another language puts them. No translation file is read.
const GERMAN = translated(HOST_REQUEST_REFUSALS, {
  keptFor: [NO.keptFor, "Entfernen Sie erst die Zeit, die Sie für {name} freihalten, oder lehnen Sie diese Anfrage ab."],
  noteTooLong: [NO.noteTooLong, "Höchstens {max, plural, one {# Zeichen} other {# Zeichen}} passen in eine Notiz."],
});

describe("what a host who answers a request is refused with (plans/171, part 3, piece 3k)", () => {
  it("each sentence reads in English as it was thrown before", () => {
    expect(HOST_REQUEST_REFUSALS).toEqual({
      answerTimePassed: "The time to answer this request has passed.",
      ownTaken: "You already have a call or a request of your own at that time, so this one cannot be accepted.",
      profileNotActive: "Your host profile is not active, so you cannot accept requests.",
      notTakingCalls: "You are not taking calls at the moment, so you cannot accept requests.",
      customerNotActive: "This customer's account is no longer active.",
      notAcceptedNow: "This request can no longer be accepted.",
      payoutNotReady: "Your payout account is not ready, so you cannot accept paid requests yet. Finish the payout setup first.",
      noLongerAvailable: "You are no longer available, so this request cannot be accepted.",
      tooNear: "There is not enough time left for this call before the next booked call, so this request can no longer be accepted.",
      keptFor: "You are keeping that time for {name}. Remove the kept time first, or decline this request.",
      keptForSomeone: "You are keeping that time for someone. Remove the kept time first, or decline this request.",
      noteTooLong: "A note can have up to {max, plural, one {# character} other {# characters}}.",
    });
  });

  it("with its blanks filled, each is the sentence a host read before, to the letter", () => {
    expect(new BookingError(NO.keptFor, { name: "Anna Lee" }).message).toBe("You are keeping that time for Anna Lee. Remove the kept time first, or decline this request.");
    expect(new BookingError(NO.keptForSomeone).message).toBe("You are keeping that time for someone. Remove the kept time first, or decline this request.");
    // Her own words with a "no": the same sentence as where she types them and where she proposes a time.
    expect(new BookingError(NO.noteTooLong, { max: LIMITS.noteMax }).message).toBe(HOST_NOTE_WORDS.tooLong);
    expect(new BookingError(NO.noteTooLong, { max: LIMITS.noteMax }).message).toBe("A note can have up to 300 characters.");
    expect(say(NO.noteTooLong, { max: 1 }, "en")).toBe("A note can have up to 1 character.");
  });

  it("a refusal knows its sentence and its values, and another language puts them in its own order", () => {
    const kept = new BookingError(NO.keptFor, { name: "Anna" });
    expect(isRefusal(kept, NO.keptFor)).toBe(true);
    expect(isRefusal(kept, NO.keptForSomeone)).toBe(false);
    expect(refusalSaid(kept, "en")).toBe(kept.message);
    expect(say(GERMAN.keptFor as string, kept.values, "de")).toBe("Entfernen Sie erst die Zeit, die Sie für Anna freihalten, oder lehnen Sie diese Anfrage ab.");
    expect(say(GERMAN.noteTooLong as string, new BookingError(NO.noteTooLong, { max: LIMITS.noteMax }).values, "de")).toBe("Höchstens 300 Zeichen passen in eine Notiz.");
    // A sentence nobody has translated is said in English, whole.
    expect(GERMAN.tooNear).toBe(NO.tooNear);
  });

  it("it is an area made for refusals, said by the server only", () => {
    expect(refusalAreas()).toContain("host-request-refusals");
    expect(AREAS["host-request-refusals"]).toBe(HOST_REQUEST_REFUSALS);
    for (const [name, words] of Object.entries(HOST_REQUEST_REFUSALS)) expect(typeof words, name).toBe("string");
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(new BookingError(NO.keptFor, { name: "Anna" }), "de")).toBe("You are keeping that time for Anna. Remove the kept time first, or decline this request.");
    // The phone apps are sent these sentences: they do not carry the area.
    expect(source("mobile/src/lib/words.ts")).not.toContain("host-request-refusals");
  });

  it("a sentence stands once: none of them is in another area of refusals, and three are read from where they stood", () => {
    const others = refusalAreas().filter((area: Area) => area !== "host-request-refusals");
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    expect(sentencesOf(HOST_REQUEST_REFUSALS).map((one) => one.english).filter((english) => elsewhere.has(english))).toEqual([]);
    // What a second answer is refused with, and what goes wrong for no reason of hers, stood in a refusals area already.
    expect(MORE_TIME_REFUSALS.gone).toBe("This request is no longer waiting for an answer.");
    expect(REQUEST_REFUSALS.wentWrong).toBe("Something went wrong. Nothing was changed. Please try again.");
    // Member time that is gone at her yes (part 4) is thrown as finished English: the same words, so the lookup finds them.
    expect(PART_NO_LONGER).toBe(NO.notAcceptedNow);
  });

  it("her two steps throw no sentence typed by hand, and the places that catch one say it in her language", () => {
    const bookings = source("src/lib/booking/bookings.ts");
    const steps = bookings.slice(bookings.indexOf("export async function decline("), bookings.indexOf("export async function createTestCall("));
    expect(steps.length).toBeGreaterThan(1000);
    expect(steps).not.toMatch(/new BookingError\(["`]/);
    expect(bookings).toContain("const NOT_WAITING = MORE_TIME_REFUSALS.gone;");
    expect(bookings).toContain("new BookingError(NO_HOST.noteTooLong, { max: LIMITS.noteMax })");
    const actions = source("src/app/bookings/[id]/actions.ts");
    expect(actions).toContain("if (error instanceof BookingError) return refusalSaid(error, language);");
    expect(actions).toContain('words(language, "request-refusals").wentWrong');
    const door = source("src/app/api/app/bookings/[id]/[step]/route.ts");
    expect(door).toContain('return error instanceof BookingError ? refuseWith("not_valid", error, language) : refuse("not_valid", said.refusals.wentWrong);');
    expect(door).not.toContain("error instanceof BookingError ? error.message : WRONG");
  });
});
