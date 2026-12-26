import { describe, expect, it } from "vitest";
import { containsPattern, isAccountNumber, personAddress, readAsked, readList, readPage, readShow } from "./search-rules";

describe("what staff typed into the admin search box", () => {
  it("reads nothing and one character as no search", () => {
    expect(readAsked("")).toEqual({ kind: "nothing" });
    expect(readAsked("   ")).toEqual({ kind: "nothing" });
    expect(readAsked("@")).toEqual({ kind: "nothing" });
    expect(readAsked("s")).toEqual({ kind: "short" });
    expect(readAsked("@m")).toEqual({ kind: "short" });
  });

  it("reads a report's number, with or without the dash", () => {
    expect(readAsked("R-1042")).toEqual({ kind: "report", number: 1042 });
    expect(readAsked(" r1042 ")).toEqual({ kind: "report", number: 1042 });
    // A name that only begins like one is a name.
    expect(readAsked("R-10a")).toEqual({ kind: "people", words: ["R-10a"], handleOnly: false });
  });

  it("reads a call's id as an id", () => {
    expect(readAsked("0B7E5C1A-1111-4222-8333-444455556666")).toEqual({ kind: "id", id: "0b7e5c1a-1111-4222-8333-444455556666" });
  });

  it("reads everything else as words about people", () => {
    expect(readAsked("sam  park")).toEqual({ kind: "people", words: ["sam", "park"], handleOnly: false });
    expect(readAsked("sam@example.com")).toEqual({ kind: "people", words: ["sam@example.com"], handleOnly: false });
    expect(readAsked("@maya")).toEqual({ kind: "people", words: ["maya"], handleOnly: true });
    // Two one-letter words are two characters: enough.
    expect(readAsked("a b")).toEqual({ kind: "people", words: ["a", "b"], handleOnly: false });
  });

  it("looks for five words at most, in a text of 100 characters at most", () => {
    const asked = readAsked("a1 b2 c3 d4 e5 f6 g7");
    expect(asked.kind === "people" && asked.words).toEqual(["a1", "b2", "c3", "d4", "e5"]);
    const long = readAsked("x".repeat(300));
    expect(long.kind === "people" && long.words[0].length).toBe(100);
  });

  it("lets a word's own signs stand for themselves in the database's pattern", () => {
    expect(containsPattern("sam")).toBe("%sam%");
    expect(containsPattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
  });
});

describe("what a page's address may ask for", () => {
  it("falls back to everyone, page 1 and no list", () => {
    expect(readShow("hosts")).toBe("hosts");
    expect(readShow("admins")).toBe("everyone");
    expect(readShow(["hosts"])).toBe("everyone");
    expect(readPage("3")).toBe(3);
    expect(readPage("0")).toBe(1);
    expect(readPage("-2")).toBe(1);
    expect(readPage("1e3")).toBe(1);
    expect(readPage("9999999")).toBe(1);
    expect(readList("calls")).toBe("calls");
    expect(readList("payments")).toBeNull();
  });

  it("takes only an account's number into a person's address", () => {
    expect(isAccountNumber("XzCBcOuu011L8YfIjHjO4q643YXjJTmr")).toBe(true);
    expect(isAccountNumber("ap-1a2b-host_3")).toBe(true);
    expect(isAccountNumber("../admin")).toBe(false);
    expect(isAccountNumber("sam@example.com")).toBe(false);
    expect(isAccountNumber("")).toBe(false);
    expect(personAddress("abc123")).toBe("/admin/people/abc123");
    expect(personAddress("a b")).toBeNull();
  });
});
