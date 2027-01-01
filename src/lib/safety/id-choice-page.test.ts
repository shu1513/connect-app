import { describe, expect, it } from "vitest";
import { idChoicePage } from "./id-choice-page";

describe("where a save of the ID choice goes back to (plans/203, part B)", () => {
  it("is the page after a call or the page of a report", () => {
    expect(idChoicePage("/calls/c3962d2a-b0b9-4f12-abb5-51817a3fded3/results")).toBe("/calls/c3962d2a-b0b9-4f12-abb5-51817a3fded3/results");
    expect(idChoicePage("/report/saved/12")).toBe("/report/saved/12");
    expect(idChoicePage("/report/saved/12?block=1")).toBe("/report/saved/12?block=1");
  });

  it("is nothing else", () => {
    for (const given of [null, undefined, 7, "", "/", "/host", "https://elsewhere.example/calls/c3962d2a-b0b9-4f12-abb5-51817a3fded3/results", "//elsewhere.example", "/calls/x/results", "/calls/c3962d2a-b0b9-4f12-abb5-51817a3fded3/results?notice=x", "/report/saved/12/../../api", "/report/saved/abc", "/report/saved/12?block=2", "/report/saved/12?block=1&next=//elsewhere.example"]) {
      expect(idChoicePage(given)).toBeNull();
    }
  });
});
