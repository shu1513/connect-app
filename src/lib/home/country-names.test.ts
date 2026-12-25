import { describe, expect, it } from "vitest";
import { countryNameSaid } from "./country-names";

describe("a country's name for a reader (plans/171, part 3, pieces 3b and 3k)", () => {
  it("English is the name our own lists write, to the letter", () => {
    expect(countryNameSaid("US", "United States", "en")).toBe("United States");
    expect(countryNameSaid("AU", "Australia", "en")).toBe("Australia");
    // Whatever the list calls it: nothing is looked up for English.
    expect(countryNameSaid("HK", "Hong Kong", "en")).toBe("Hong Kong");
  });

  it("another language has its own name for it, which nobody translated", () => {
    expect(countryNameSaid("AU", "Australia", "de")).toBe("Australien");
    expect(countryNameSaid("JP", "Japan", "fr")).toBe("Japon");
    expect(countryNameSaid("NZ", "New Zealand", "es")).toBe("Nueva Zelanda");
  });

  it("a language or a country nobody knows reads the English name", () => {
    expect(countryNameSaid("AU", "Australia", "not a language")).toBe("Australia");
    expect(countryNameSaid("not a country", "Somewhere", "de")).toBe("Somewhere");
  });
});
