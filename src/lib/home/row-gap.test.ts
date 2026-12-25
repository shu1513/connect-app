import { describe, expect, it } from "vitest";
import { CALL_NOW_WORDS } from "./call-now-words";
import { gapIn } from "./row-gap";

describe("what stands between two sentences in one line", () => {
  it("is a space in English, and what the reader's language writes between its two blanks", () => {
    expect(gapIn(CALL_NOW_WORDS.row)).toBe(" ");
    expect(gapIn("{before}{next}")).toBe("");
    expect(gapIn("{before} | {next}")).toBe(" | ");
  });

  it("is a space when a translation lost a blank or turned the two around", () => {
    for (const row of ["", "{before}", "{next} {before}", "x"]) expect(gapIn(row), row).toBe(" ");
  });
});
