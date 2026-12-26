import { describe, expect, it } from "vitest";
import { historyAddress, isAccountId } from "./history-rules";

describe("the address of the page History (plans/178, part 3)", () => {
  it("has only what was chosen, and no page number for the first page", () => {
    expect(historyAddress({})).toBe("/admin/history");
    expect(historyAddress({ page: 1 })).toBe("/admin/history");
    expect(historyAddress({ staff: "abc" })).toBe("/admin/history?staff=abc");
    expect(historyAddress({ staff: "abc", person: "x_1-Z", page: 3 })).toBe("/admin/history?staff=abc&person=x_1-Z&page=3");
    expect(historyAddress({ person: "p", page: 2 })).toBe("/admin/history?person=p&page=2");
  });

  it("takes only an account's number as a choice: never an email address or other typed text", () => {
    expect(isAccountId("Qm3x_-9")).toBe(true);
    for (const text of ["", "sam@example.com", "a b", "a&b=1", "x".repeat(65)]) expect(isAccountId(text)).toBe(false);
  });
});
