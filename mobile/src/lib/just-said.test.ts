import { keepSaid, REQUESTS_SAID, saidFor, takeSaid } from "./just-said";

describe("the sentence handed from a form to the screen after it", () => {
  it("is there for that screen, for a few seconds, and for no other", () => {
    keepSaid("a", "Sent.", 1_000);
    expect(saidFor("a", 1_500)).toBe("Sent.");
    expect(saidFor("b", 1_500)).toBeNull();
    expect(saidFor(null, 1_500)).toBeNull();
    expect(saidFor("a", 11_000)).toBeNull();
    expect(saidFor("a", 500)).toBeNull();
  });

  it("is said once by the list a form on its own screen leads back to", () => {
    keepSaid(REQUESTS_SAID, "Sent.", 1_000, "request-1");
    expect(takeSaid("a", 1_500)).toBeNull();
    expect(takeSaid(REQUESTS_SAID, 1_500)).toEqual({ words: "Sent.", about: "request-1" });
    expect(takeSaid(REQUESTS_SAID, 1_600)).toBeNull();
    keepSaid(REQUESTS_SAID, "Sent.", 1_000);
    expect(takeSaid(REQUESTS_SAID, 20_000)).toBeNull();
  });
});
