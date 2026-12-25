import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { BookingError, refused } from "@/lib/booking/refused";
import { isRefusal } from "@/lib/home/refusal";
import { MEMBER_BOOK_PAGE, MEMBER_BOOK_REFUSALS } from "./book-sentences";
import { paidButTooSoon } from "./book-words";

// A member's booking tells three of its refusals from every other. The step itself asks the database and Stripe
// (the check scripts cover it); here: that the three are asked by their name, and that asking by the name gives
// what comparing the English text gave (plans/171, part 4, piece 4a). Since piece 4c each of the three is a
// sentence of an area ("booking-refusals", "member-book-refusals"), named in the step by the same three names.
const book = readFileSync("src/lib/membership/book.ts", "utf8");
const LISTS: Record<string, Record<string, unknown>> = { BOOKING_REFUSALS, NO: MEMBER_BOOK_REFUSALS };
const textOf = (name: string): string => {
  const found = new RegExp(`^const ${name} = (BOOKING_REFUSALS|NO)\\.(\\w+);$`, "m").exec(book);
  const text = found ? LISTS[found[1]][found[2]] : undefined;
  if (typeof text !== "string") throw new Error(`${name} is not a sentence of a refusals area in book.ts any more: bring this test up to date`);
  return text;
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
    expect(book).toContain("const NO = MEMBER_BOOK_REFUSALS;");
    // A refusal that ends only this press is thrown on as it is, so that it is said in the reader's language.
    expect(book).toContain("if (!saved || (!overlap && isRefusal(error, OUT_OF_DATE))) throw overlap ? new BookingError(NOT_OPEN) : error;");
    // A time that is too close is told by which refusal it is, never by how its English begins (piece 4c).
    expect(book).not.toContain("startsWith(");
    expect(book).toContain("return endAs(saved, overlap || isRefusal(error, NOT_OPEN) ? PAID_BUT_TIME_GONE : ((error instanceof BookingError ? paidButTooSoon(error) : null) ?? lost));");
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

  it("a time that became too close after the month was paid: the sentence the page glued before, for each form of her notice", () => {
    // Before: "Your month's payment went through. " and the refusal as it was thrown.
    const before = (refusal: string): string => `Your month's payment went through. ${refusal}`;
    for (const minutes of [10, 45, 60, 90, 240, 1440, 2880]) {
      const error = refused.tooSoon("Hana", minutes);
      expect(paidButTooSoon(error), String(minutes)).toBe(before(error.message));
    }
    // Any other refusal is none of these: its own message is kept.
    for (const other of [refused.takenThen(), refused.requestsOff(), new BookingError(BOOKING_REFUSALS.noLongerOpen), new BookingError(MEMBER_BOOK_REFUSALS.pastMonth)]) expect(paidButTooSoon(other)).toBeNull();
    expect(MEMBER_BOOK_PAGE.ended.paidButTimeGone).toBe("Your month's payment went through, but that time is no longer open. Please choose another.");
  });
});
