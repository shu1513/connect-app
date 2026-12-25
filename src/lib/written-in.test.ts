import { describe, expect, it } from "vitest";
import { LANGUAGES } from "./home/languages";
import { writtenIn } from "./written-in";

describe("whether what the app writes to a person is translated into a language yet", () => {
  it("English always is; no other language is until a round of translating has filled the emails' frame", () => {
    expect(writtenIn("en")).toBe(true);
    // Today nothing of part 5 is translated: every other language waits, so everybody is written to in English.
    for (const { code } of LANGUAGES) if (code !== "en") expect(writtenIn(code), code).toBe(false);
  });
});
