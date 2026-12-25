import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EMAIL_FRAME } from "./email-frame-words";
import { LANGUAGES } from "./home/languages";
import { writtenIn } from "./written-in";

/** A folder of translations with one German file of the emails' frame. */
function folderWith(frame: Record<string, [string, string]>): string {
  const folder = mkdtempSync(path.join(tmpdir(), "written-in-"));
  mkdirSync(path.join(folder, "de"));
  writeFileSync(path.join(folder, "de", "email-frame.json"), JSON.stringify(frame));
  return folder;
}

describe("whether what the app writes to a person is translated into a language yet", () => {
  it("English always is; no other language is until a round of translating has filled the emails' greeting", () => {
    expect(writtenIn("en")).toBe(true);
    // Today nothing of part 5 is translated: every other language waits, so everybody is written to in English.
    for (const { code } of LANGUAGES) if (code !== "en") expect(writtenIn(code, undefined, false), code).toBe(false);
  });

  it("asks the translation file, not the wording: a greeting that reads like the English one counts, one made from an older English greeting does not", () => {
    expect(writtenIn("de", folderWith({ hi: [EMAIL_FRAME.hi, "Hallo {name},"] }), false)).toBe(true);
    expect(writtenIn("de", folderWith({ hi: [EMAIL_FRAME.hi, EMAIL_FRAME.hi] }), false)).toBe(true);
    expect(writtenIn("de", folderWith({ hi: ["Dear {name},", "Hallo {name},"] }), false)).toBe(false);
    // The rest of the frame alone is not the greeting.
    expect(writtenIn("de", folderWith({ hello: [EMAIL_FRAME.hello, "Hallo,"] }), false)).toBe(false);
    // Another language has no file in that folder.
    expect(writtenIn("ja", folderWith({ hi: [EMAIL_FRAME.hi, "Hallo {name},"] }), false)).toBe(false);
  });

  it("on a test server that marks waiting sentences every language counts, so a moved email shows its marks", () => {
    expect(writtenIn("de", folderWith({}), true)).toBe(true);
  });
});
