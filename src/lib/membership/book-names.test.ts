import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BookingError } from "@/lib/booking/refused";
import { isRefusal } from "@/lib/home/refusal";

// A member's booking tells three of its refusals from every other. The step itself asks the database and Stripe
// (the check scripts cover it); here: that the three are asked by their name, and that asking by the name gives
// what comparing the English text gave (plans/171, part 4, piece 4a).
const book = readFileSync("src/lib/membership/book.ts", "utf8");
const textOf = (name: string): string => {
  const found = new RegExp(`^const ${name} = "(.*)";$`, "m").exec(book);
  if (!found) throw new Error(`${name} is not a plain sentence in book.ts any more: bring this test up to date`);
  return found[1];
};
const NAMES = ["OUT_OF_DATE", "NOT_OPEN", "WRONG_MONTH"] as const;

describe("a member's booking tells its refusals apart by name (plans/171, part 4, piece 4a)", () => {
  it("the three sentences read as before", () => {
    expect(NAMES.map(textOf)).toEqual([
      "This form is out of date. Please reload the page.",
      "That time is no longer open. Please choose another.",
      "The month this booking was made from can no longer be booked from. Please choose a time again.",
    ]);
  });

  it("the English text of a refusal is compared nowhere in the step: each is asked by its name", () => {
    expect(book).not.toMatch(/\.message [!=]==/);
    expect(book).not.toMatch(/lost [!=]== (OUT_OF_DATE|NOT_OPEN|WRONG_MONTH)/);
    expect(book).toContain("if (error instanceof BookingError && isRefusal(error, WRONG_MONTH)) return endAs(booking, WRONG_MONTH);");
    expect(book).toContain("if (booking && error instanceof BookingError && !isRefusal(error, OUT_OF_DATE)) return endAs(booking, error.message);");
    expect(book).toContain("if (!saved || (!overlap && isRefusal(error, OUT_OF_DATE))) throw new BookingError(lost);");
    expect(book).toContain("return endAs(saved, overlap || isRefusal(error, NOT_OPEN) ? PAID_BUT_TIME_GONE : lost.startsWith(BOOK_WORDS.tooSoonTitle) ? paidButTooSoon(lost) : lost);");
    // What is written on a request that ended is still the refusal's English message.
    expect(book).toContain("const lost = overlap ? NOT_OPEN : error instanceof BookingError ? error.message : null;");
  });

  it("asked by its name, each decides as its English text did, for every refusal the step can meet", () => {
    const others = ["You cannot book a call with yourself.", "You have no membership time with this host to book from right now.", "This time starts too soon. Hana takes requests until 1 day before a time.", ""];
    for (const name of NAMES) {
      const text = textOf(name);
      const met = [...NAMES.map(textOf), ...others, `${text} `, text.toLowerCase(), text.slice(0, -1)];
      for (const one of met) {
        const error = new BookingError(one);
        expect(isRefusal(error, text), `${name}: ${one}`).toBe(error.message === text);
      }
      // An error that is no refusal was never one of them (each place asks `instanceof BookingError` first, as before).
      expect(isRefusal(new Error(text), text)).toBe(false);
    }
  });
});
