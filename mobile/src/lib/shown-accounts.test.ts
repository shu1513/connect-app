import { shownAccounts } from "./shown-accounts";

describe("a customer's connected accounts, as a host's app reads them (plans/132)", () => {
  it("takes the list the server sends", () => {
    const list = [{ label: "Instagram", name: "ben.bakes", url: "https://www.instagram.com/ben.bakes" }];
    expect(shownAccounts(list)).toEqual(list);
  });

  it("an older server sends none, and that is nothing to draw", () => {
    expect(shownAccounts(undefined)).toEqual([]);
    expect(shownAccounts(null)).toEqual([]);
    expect(shownAccounts("Instagram @ben")).toEqual([]);
  });

  it("leaves out what is not whole, and any address that is not a locked one", () => {
    const good = { label: "YouTube", name: "ben", url: "https://www.youtube.com/@ben" };
    expect(shownAccounts([good, { label: "TikTok", name: "ben" }, { label: "", name: "x", url: "https://example.test" }, { label: "X", name: "ben", url: "http://x.com/ben" }, { label: "X", name: "ben", url: "javascript:alert(1)" }, null, "x"])).toEqual([good]);
  });
});
