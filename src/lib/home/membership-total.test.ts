import { describe, expect, it } from "vitest";
import { monthTotalCents } from "@/lib/membership/rules";
import { monthTotalWords } from "./membership-total";

const line = (typedPrice: string, minutes = 120, regularPricePer15Cents: number | null = 2500, timeWords = "2 hours") => monthTotalWords({ typedPrice, minutes, timeWords, regularPricePer15Cents });

describe("what a month costs a member, said while the host types", () => {
  it("says the month's amount and what the same time costs at her regular price, to the letter", () => {
    expect(line("20.00")).toBe("Members pay $160.00 a month. Your regular price for 2 hours is $200.00.");
    expect(line("20")).toBe("Members pay $160.00 a month. Your regular price for 2 hours is $200.00.");
    expect(line("7,50", 30, 1000, "30 minutes")).toBe("Members pay $15.00 a month. Your regular price for 30 minutes is $20.00.");
  });

  it("leaves the regular price out where it comes to the same amount, or is not known", () => {
    expect(line("25.00")).toBe("Members pay $200.00 a month.");
    expect(line("20.00", 120, null)).toBe("Members pay $160.00 a month.");
  });

  it("says nothing for a price that is not an amount in whole cents", () => {
    for (const typed of ["", " ", "abc", "7.505", "-5", "0", "0.00", "1e3", "5."]) expect(line(typed), typed).toBeNull();
    expect(line("20.00", 0)).toBeNull();
    expect(line("20.00", 12.5)).toBeNull();
  });

  it("comes to the amount the server works out for the page that confirms", () => {
    for (const [cents, minutes] of [[2000, 120], [100, 30], [1333, 90], [250000, 6000]] as const) {
      expect(line((cents / 100).toFixed(2), minutes, null)).toBe(`Members pay $${(monthTotalCents(cents, minutes) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} a month.`);
    }
  });
});
