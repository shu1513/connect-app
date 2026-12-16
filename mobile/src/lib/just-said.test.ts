import { keepSaid, saidFor } from "./just-said";

describe("the sentence handed from a form to the screen after it", () => {
  it("is there for that screen, for a few seconds, and for no other", () => {
    keepSaid("a", "Sent.", 1_000);
    expect(saidFor("a", 1_500)).toBe("Sent.");
    expect(saidFor("b", 1_500)).toBeNull();
    expect(saidFor(null, 1_500)).toBeNull();
    expect(saidFor("a", 11_000)).toBeNull();
    expect(saidFor("a", 500)).toBeNull();
  });
});
