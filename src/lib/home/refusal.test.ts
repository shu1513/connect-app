import { describe, expect, it } from "vitest";
import { isRefusal, isRefusalOf, Refusal } from "./refusal";

class BookingError<T extends string = string> extends Refusal<T> {}

const WORDS = {
  gone: "This time is no longer open.",
  tooMany: "You can have {limit, plural, one {# open request} other {# open requests}} with {host}.",
} as const;

describe("a refusal that knows its sentence", () => {
  it("says itself in English as its message, and keeps the sentence and its values", () => {
    const error = new BookingError(WORDS.tooMany, { limit: 3, host: "Maya" });
    expect(error.message).toBe("You can have 3 open requests with Maya.");
    expect(error.sentence).toBe(WORDS.tooMany);
    expect(error.values).toEqual({ limit: 3, host: "Maya" });
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(BookingError);
  });

  it("a sentence without blanks needs no values", () => {
    const error = new BookingError(WORDS.gone);
    expect(error.message).toBe(WORDS.gone);
    expect(error.values).toEqual({});
  });

  it("a blank that was forgotten does not compile", () => {
    // @ts-expect-error the sentence has two blanks
    new BookingError(WORDS.tooMany);
    // @ts-expect-error a count needs a number
    new BookingError(WORDS.tooMany, { limit: "3", host: "Maya" });
  });

  it("a text made the old way is its own sentence, braces and all", () => {
    const name: string = "Sam {the} Great";
    const error = new BookingError(`${name} is not taking calls.`);
    expect(error.message).toBe("Sam {the} Great is not taking calls.");
    expect(error.sentence).toBe(error.message);
  });

  it("which refusal it is, is asked by the sentence and never by the text", () => {
    expect(isRefusal(new BookingError(WORDS.gone), WORDS.gone)).toBe(true);
    expect(isRefusal(new BookingError(WORDS.tooMany, { limit: 1, host: "Maya" }), WORDS.gone)).toBe(false);
    expect(isRefusal(new Error(WORDS.gone), WORDS.gone)).toBe(false);
    // One of a few, for a place that treats those few alike (plans/171, part 3, piece 3a).
    expect(isRefusalOf(new BookingError(WORDS.gone), [WORDS.tooMany, WORDS.gone])).toBe(true);
    expect(isRefusalOf(new BookingError(WORDS.tooMany, { limit: 1, host: "Maya" }), Object.values(WORDS))).toBe(true);
    expect(isRefusalOf(new BookingError(WORDS.gone), [WORDS.tooMany])).toBe(false);
    expect(isRefusalOf(new BookingError(WORDS.gone), [])).toBe(false);
    // A text that only reads the same is not the refusal: an error that is no refusal, and a refusal filled in.
    expect(isRefusalOf(new Error(WORDS.gone), [WORDS.gone])).toBe(false);
    expect(isRefusalOf(new BookingError(WORDS.tooMany, { limit: 1, host: "Maya" }), ["You can have 1 open request with Maya."])).toBe(false);
  });
});
