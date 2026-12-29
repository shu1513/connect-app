import { describe, expect, it } from "vitest";
import { handleKey, handleProblem, handleShapeProblem, HANDLE_MAX, suggestedHandle, tidyHandle } from "./handles";

describe("tidyHandle", () => {
  it("removes spaces, a leading @ and capital letters", () => {
    expect(tidyHandle("  @Jane_Doe ")).toBe("jane_doe");
  });
});

describe("handleKey", () => {
  it("ignores underscores, so look-alikes collide", () => {
    expect(handleKey("kim_k")).toBe(handleKey("kimk"));
    expect(handleKey("k_i_m_k")).toBe("kimk");
  });
});

describe("handleProblem", () => {
  it.each(["jane", "jane_doe", "j4ne", "abc", "a_b_c", "x".repeat(30)])("accepts %s", (handle) => {
    expect(handleProblem(handle)).toBeNull();
  });

  it.each([
    ["ab", "too short"],
    ["x".repeat(31), "too long"],
    ["a_b", "fewer than 3 letters or numbers"],
    ["_jane", "leading underscore"],
    ["jane_", "trailing underscore"],
    ["jane__doe", "double underscore"],
    ["jane.doe", "full stop"],
    ["jane-doe", "hyphen"],
    ["jane doe", "space"],
    ["Jane", "capital letter (must be tidied first)"],
    ["jané", "accented letter"],
    ["jаne", "Cyrillic look-alike letter"],
    ["jane​", "invisible character"],
    ["ｊａｎｅ", "full-width letters"],
    // Sent straight to the server with no screen in between (the founder, 28 December 2026): nothing that could steer an address.
    ["../signout", "a way up a folder"],
    ["sign/out", "slash"],
    ["sign\\out", "backslash"],
    ["%2e%2e", "percent sign"],
    ["jane@doe", "an @ inside"],
    ["jane?x=1", "question mark"],
    ["jane#x", "hash sign"],
  ])("refuses %s (%s)", (handle) => {
    expect(handleProblem(handle)).not.toBeNull();
  });

  it.each(["admin", "support", "ad_min", "sup_port", "connect", "creatorblvd", "creator_blvd", "creatorblvdapp", "official", "stripe", "signout", "sign_out", "search", "messages", "creators", "creatorblvd_support", "official_creatorblvd", "creatorblvdteam", "trust_and_safety", "reset_password"])("blocks %s", (handle) => {
    expect(handleProblem(handle)?.message).toBe("That handle is not available.");
  });
});

describe("handleShapeProblem: what an address is checked with before a host is looked up", () => {
  it("lets a blocked name through, so a host who took it before it was blocked keeps her page", () => {
    for (const name of ["search", "signout", "creatorblvd_support"]) {
      expect(handleShapeProblem(name)).toBeNull();
      expect(handleProblem(name)).not.toBeNull();
    }
  });
  it("refuses what could never be a handle", () => {
    for (const name of ["..", "../admin", "a.b", "Jane", "ab", "jane__doe", "%2e%2e"]) expect(handleShapeProblem(name)).not.toBeNull();
  });
});

describe("suggestedHandle (plans/181: the address the field starts with)", () => {
  it("is made from her display name, and passes the rules of a handle", () => {
    expect(suggestedHandle("Maya Lopez")).toBe("maya_lopez");
    expect(suggestedHandle("  José  Ñandú-Pérez ")).toBe("jose_nandu_perez");
    expect(suggestedHandle("Maya.Cooks 22")).toBe("maya_cooks_22");
    for (const name of ["Maya Lopez", "Dr. O'Neil", "A B C"]) expect(handleProblem(suggestedHandle(name)!)).toBeNull();
  });

  it("gets a number at its end when the one before is taken", () => {
    expect(suggestedHandle("Maya Lopez", 2)).toBe("maya_lopez2");
    expect(suggestedHandle("Maya Lopez", 9)).toBe("maya_lopez9");
    // A long name keeps to the longest a handle may be, number included, and never ends in "_" before it.
    const long = suggestedHandle("Maximiliana Alexandrina Wolfeschlegelstein", 3)!;
    expect(long.length).toBeLessThanOrEqual(HANDLE_MAX);
    expect(long).toMatch(/[a-z]3$/);
  });

  it("is none for a name that gives no allowed handle", () => {
    // Fewer than three plain letters: a name in another alphabet, or a very short one.
    expect(suggestedHandle("真由美")).toBeNull();
    expect(suggestedHandle("Li")).toBeNull();
    expect(suggestedHandle("")).toBeNull();
    // A handle nobody may take. With a number it is another handle, which the rules allow.
    expect(suggestedHandle("Support")).toBeNull();
    expect(suggestedHandle("Support", 2)).toBe("support2");
  });
});
