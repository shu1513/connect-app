import type { AppSure } from "../../../src/lib/app-door/types";
import { TOO_SOON_MS } from "./ask-box-rules";
import { endMessageBoxOf, endPressCounts } from "./end-ask-rules";

const sure: AppSure = { title: "Are you sure you want to end Sam Carter's membership?", words: ["Their upcoming member calls would be cancelled."], yes: "End membership", no: "Not yet", message: { hint: "Add a message to Sam Carter (optional)", max: 300 } };

describe("the box for a few words in the question before \"End membership\" (plans/196)", () => {
  it("is taken when it is whole, with nothing added", () => {
    expect(endMessageBoxOf(sure)).toEqual({ hint: "Add a message to Sam Carter (optional)", max: 300 });
    expect(endMessageBoxOf({ ...sure, message: { hint: "Add a message (optional)", max: 300, more: "x" } as AppSure["message"] })).toEqual({ hint: "Add a message (optional)", max: 300 });
  });
  it("is none from a server that sends none, or one that is not sound: the question is then asked as it always was", () => {
    expect(endMessageBoxOf(null)).toBeNull();
    expect(endMessageBoxOf(undefined)).toBeNull();
    expect(endMessageBoxOf({ ...sure, message: undefined })).toBeNull();
    for (const message of [null, "box", [], { hint: " ", max: 300 }, { hint: "x", max: 0 }, { hint: "x", max: 1.5 }, { hint: "x", max: "300" }, { hint: "x", max: 5000 }, { max: 300 }]) expect(endMessageBoxOf({ ...sure, message: message as AppSure["message"] })).toBeNull();
  });
  it("a press on its own \"End membership\" counts only a moment after the question opened", () => {
    const opened = 1_000_000;
    expect(endPressCounts(opened, opened + TOO_SOON_MS - 1)).toBe(false);
    expect(endPressCounts(opened, opened + TOO_SOON_MS)).toBe(true);
    expect(endPressCounts(0, opened)).toBe(false);
  });
});
