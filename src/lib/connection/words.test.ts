import { describe, expect, it } from "vitest";
import { APP_CHECK_WORDS, checkWords } from "./words";

describe("the sentences around the connection check", () => {
  it("the website's are word for word what its test box always said", () => {
    expect(checkWords("website")).toEqual({
      start: "Test your connection",
      // Nothing beside the button on the website since 21 December 2026 (less to read). The app keeps its camera sentence.
      startSmall: "",
      testing: "Testing your connection… This takes about 12 seconds. You do not have to wait for it.",
      again: "Test again",
    });
  });
  it("the app's say that the camera's picture is sent, before the check and while it runs, and never that the camera is not used", () => {
    const app = checkWords("app");
    expect(app.startSmall).toMatch(/sends your camera's picture/);
    expect(app.testing).toMatch(/camera's picture is being sent/);
    expect(app.testing.startsWith(checkWords("website").testing)).toBe(true);
    for (const said of Object.values(app)) expect(said).not.toMatch(/does not use your camera/);
    // The two buttons are the website's.
    expect(app.start).toBe(checkWords("website").start);
    expect(app.again).toBe(checkWords("website").again);
  });
  it("nothing the app says is about a project, a contribution, a diary or a tip", () => {
    for (const said of [...Object.values(checkWords("app")), ...Object.values(APP_CHECK_WORDS)]) expect(said).not.toMatch(/project|contribut|diary|tip\b|gift/i);
  });
});
