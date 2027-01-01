import { describe, expect, it } from "vitest";
import { ID_OFFER, idChoiceOffered } from "./id-offer-rules";

const set = (...ids: string[]) => new Set(ids);
const offered = (lastCustomers: string[], marked: string[], about: string, confirmed: string[] = []) => idChoiceOffered({ lastCustomers, marked: set(...marked), confirmed: set(...confirmed), about });

describe("the host's ID choice after 2 of her last 5 calls (plans/203, part B)", () => {
  it("is 2 people within 5 calls", () => {
    expect(ID_OFFER).toEqual({ calls: 5, people: 2 });
  });

  it("is not offered at her first block", () => {
    expect(offered(["sam", "ana", "tom", "liv"], ["sam"], "sam")).toBe(false);
  });

  it("is offered at the second different person, also with a good call in between", () => {
    expect(offered(["tom", "ana", "sam"], ["sam", "tom"], "tom")).toBe(true);
  });

  it("is offered to a host whose first two calls both ended so", () => {
    expect(offered(["tom", "sam"], ["sam", "tom"], "tom")).toBe(true);
  });

  it("looks at her last 5 calls only", () => {
    // Sam's call is her sixth-last.
    expect(offered(["tom", "ana", "liv", "kai", "noa", "sam"], ["sam", "tom"], "tom")).toBe(false);
    expect(offered(["tom", "ana", "liv", "kai", "sam", "noa"], ["sam", "tom"], "tom")).toBe(true);
  });

  it("counts a person once, however many of the calls were theirs", () => {
    expect(offered(["sam", "sam", "sam", "sam", "sam"], ["sam"], "sam")).toBe(false);
  });

  it("does not count someone who had confirmed their ID", () => {
    expect(offered(["tom", "sam"], ["sam", "tom"], "tom", ["sam"])).toBe(false);
    expect(offered(["tom", "sam"], ["sam", "tom"], "tom", ["tom"])).toBe(false);
    expect(offered(["tom", "sam", "liv"], ["sam", "tom", "liv"], "tom", ["sam"])).toBe(true);
  });

  it("is only about the person she has just blocked or reported, and only if they were in those calls", () => {
    expect(offered(["tom", "sam"], ["sam", "tom", "zoe"], "zoe")).toBe(false);
    expect(offered(["tom", "sam", "ana"], ["sam", "tom"], "ana")).toBe(false);
  });
});
