import { describe, expect, it } from "vitest";
import { membershipRow, membershipRowStep, membershipTyped } from "./row-address";

describe("what she typed, as the Membership row's address carries it (plans/193)", () => {
  it("keeps a price and a time as they were typed", () => {
    expect(membershipTyped("15.00", "60")).toEqual({ price: "15.00", minutes: "60" });
    expect(membershipTyped(" 7,5 ", "120")).toEqual({ price: "7,5", minutes: "120" });
    expect(membershipTyped("7.509", "60").price).toBe("7.509");
  });

  it("never makes another number out of something that is not plain digits", () => {
    // "1e1" is 10 to a browser's number field; its digits alone would read 11.
    for (const typed of ["1e1", "-5", "1.2.3", "$15", "15.", "abc", "", null, undefined, {}]) expect(membershipTyped(typed, "60").price).toBe("");
    for (const typed of ["6e1", "-60", "60.5", "", null]) expect(membershipTyped("15.00", typed).minutes).toBe("");
  });

  it("writes the open row, with the step it shows", () => {
    expect(membershipRow({ price: "15.00", minutes: "60" }, "hours")).toBe("/host?at=membership&memberPrice=15.00&memberMinutes=60&step=hours#membership");
    expect(membershipRow(null)).toBe("/host?at=membership#membership");
    expect(membershipRowStep("ask-on")).toBe("ask-on");
    expect(membershipRowStep("save")).toBeNull();
  });
});
