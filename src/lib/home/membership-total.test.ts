import { describe, expect, it } from "vitest";
import { monthTotalCents } from "@/lib/membership/rules";
import { MEMBERSHIP_TOTAL_WORDS, monthTotalWords } from "./membership-total";

const line = (typedPrice: string, minutes = 120, regularPricePer15Cents: number | null = 2500, timeWords = "2 hours") => monthTotalWords({ typedPrice, minutes, timeWords, regularPricePer15Cents });

describe("what a month costs a member, said while the host types", () => {
  it("says the month's amount and what the same time costs at her regular price, to the letter", () => {
    // (What she types is her member price per hour, plans/194, part 4: $80 an hour is $20 for 15 minutes.)
    expect(line("80.00")).toBe("Members pay $160.00 a month and get 2 hours of talk time with me. Your regular price for 2 hours is $200.00.");
    expect(line("80")).toBe("Members pay $160.00 a month and get 2 hours of talk time with me. Your regular price for 2 hours is $200.00.");
    expect(line("30,00", 30, 1000, "30 minutes")).toBe("Members pay $15.00 a month and get 30 minutes of talk time with me. Your regular price for 30 minutes is $20.00.");
  });

  it("leaves the regular price out where it comes to the same amount, or is not known", () => {
    expect(line("100.00")).toBe("Members pay $200.00 a month and get 2 hours of talk time with me.");
    expect(line("80.00", 120, null)).toBe("Members pay $160.00 a month and get 2 hours of talk time with me.");
    // A price per hour that cannot be divided by four to the cent is counted as it is taken: $79.99 as $80.00.
    expect(line("79.99", 120, null)).toBe("Members pay $160.00 a month and get 2 hours of talk time with me.");
  });

  it("says nothing for a price that is not an amount in whole cents", () => {
    for (const typed of ["", " ", "abc", "7.505", "-5", "0", "0.00", "1e3", "5."]) expect(line(typed), typed).toBeNull();
    expect(line("80.00", 0)).toBeNull();
    expect(line("80.00", 12.5)).toBeNull();
  });

  it("says a translated line in the order the translation has, and English without one", () => {
    const german = { membersPay: "Mitglieder zahlen {amount} im Monat.", membersPayRegular: "Dein regulärer Preis für {time} ist {regular}; Mitglieder zahlen {amount} im Monat." } as unknown as typeof MEMBERSHIP_TOTAL_WORDS;
    const input = { typedPrice: "80.00", minutes: 120, timeWords: "2 Stunden", regularPricePer15Cents: 2500 };
    expect(monthTotalWords(input, german, "de")).toBe("Dein regulärer Preis für 2 Stunden ist $200.00; Mitglieder zahlen $160.00 im Monat.");
    expect(monthTotalWords({ ...input, regularPricePer15Cents: null }, german, "de")).toBe("Mitglieder zahlen $160.00 im Monat.");
    expect(monthTotalWords({ ...input, timeWords: "2 hours" }, MEMBERSHIP_TOTAL_WORDS, "en")).toBe(line("80.00"));
    expect(MEMBERSHIP_TOTAL_WORDS).toEqual({ membersPay: "Members pay {amount} a month and get {time} of talk time with me.", membersPayRegular: "Members pay {amount} a month and get {time} of talk time with me. Your regular price for {time} is {regular}." });
  });

  it("writes the time in the language of the sentence it stands in: English while that sentence waits (piece 4d)", () => {
    // A made-up German that has the first sentence only: the second still waits, as the words of a language hand it out.
    const partial = { membersPay: "Mitglieder zahlen {amount} im Monat.", membersPayRegular: MEMBERSHIP_TOTAL_WORDS.membersPayRegular } as unknown as typeof MEMBERSHIP_TOTAL_WORDS;
    const input = { typedPrice: "160.00", minutes: 60, timeWords: "1 Stunde", regularPricePer15Cents: 1000 };
    expect(monthTotalWords(input, partial, "de")).toBe("Members pay $160.00 a month and get 1 hour of talk time with me. Your regular price for 1 hour is $40.00.");
    expect(monthTotalWords({ ...input, minutes: 150, timeWords: "2 Stunden 30 Minuten" }, partial, "de")).toBe("Members pay $400.00 a month and get 2 hours 30 minutes of talk time with me. Your regular price for 2 hours 30 minutes is $100.00.");
    // The sentence that is translated keeps the time as the list says it.
    const whole = { ...partial, membersPayRegular: "Dein regulärer Preis für {time} ist {regular}; Mitglieder zahlen {amount} im Monat." } as unknown as typeof MEMBERSHIP_TOTAL_WORDS;
    expect(monthTotalWords(input, whole, "de")).toBe("Dein regulärer Preis für 1 Stunde ist $40.00; Mitglieder zahlen $160.00 im Monat.");
    // And an English reader gets the time as the list says it, as before.
    expect(monthTotalWords({ ...input, timeWords: "1 hour" }, MEMBERSHIP_TOTAL_WORDS, "en")).toBe("Members pay $160.00 a month and get 1 hour of talk time with me. Your regular price for 1 hour is $40.00.");
  });

  it("comes to the amount the server works out for the page that confirms", () => {
    // (The time is said as the list's words hand it in: this helper always hands in "2 hours".)
    for (const [cents, minutes] of [[2000, 120], [100, 30], [1333, 90], [250000, 6000]] as const) {
      expect(line(((cents * 4) / 100).toFixed(2), minutes, null)).toBe(`Members pay $${(monthTotalCents(cents, minutes) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} a month and get 2 hours of talk time with me.`);
    }
  });
});

describe("the line in the money of her price (plans/182-a-hosts-own-currency.md, part 7)", () => {
  const typed = { typedPrice: "80.00", minutes: 120, timeWords: "2 hours", regularPricePer15Cents: 2500 };
  it("writes both amounts in that money, and US dollars when none is said", () => {
    expect(monthTotalWords({ ...typed, currency: "aud" })).toBe("Members pay A$160.00 a month and get 2 hours of talk time with me. Your regular price for 2 hours is A$200.00.");
    expect(monthTotalWords({ ...typed, regularPricePer15Cents: null, currency: "aud" })).toBe("Members pay A$160.00 a month and get 2 hours of talk time with me.");
    expect(monthTotalWords({ ...typed, currency: "usd" })).toBe("Members pay $160.00 a month and get 2 hours of talk time with me. Your regular price for 2 hours is $200.00.");
    expect(monthTotalWords(typed)).toBe("Members pay $160.00 a month and get 2 hours of talk time with me. Your regular price for 2 hours is $200.00.");
  });
});
