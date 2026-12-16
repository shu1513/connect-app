import { describe, expect, it } from "vitest";
import { containsPattern, dailyDraw, drawDay, exploreOrder, keyUsable, leadingAccount, matchRank, orderResults, SEARCH, searchTerms } from "./search-rules";

const hana = { displayName: "Hana Host", handle: "hana_host", handleKey: "hanahost", socials: ["hana.live", "hana_h"] };

describe("cleaning what was typed", () => {
  it("ignores capitals, a leading @ and extra spaces", () => {
    expect(searchTerms("  @Hana_Host ")).toEqual({ text: "hana_host", key: "hanahost" });
    expect(searchTerms("Hana   Host")).toEqual({ text: "hana host", key: "hanahost" });
  });
  it("finds nothing for fewer than 2 characters", () => {
    expect(searchTerms("")).toBeNull();
    expect(searchTerms(" @ ")).toBeNull();
    expect(searchTerms("h")).toBeNull();
    expect(searchTerms("ha")).not.toBeNull();
  });
  it("cuts very long input", () => {
    expect(searchTerms("a".repeat(500))!.text.length).toBe(SEARCH.max);
  });
  it("does not let underscores alone match everyone", () => {
    const terms = searchTerms("__")!;
    expect(terms.key).toBe("");
    expect(keyUsable(terms)).toBe(false);
  });
});

describe("matching safely", () => {
  it("treats %, _ and \\ as plain text", () => {
    expect(containsPattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
    expect(containsPattern("hana")).toBe("%hana%");
  });
});

describe("how well a host matches", () => {
  const rank = (typed: string) => matchRank(hana, searchTerms(typed)!);
  it("an exact handle or social name comes first", () => {
    expect(rank("hana_host")).toBe(0);
    expect(rank("@HANA_HOST")).toBe(0);
    expect(rank("hana.live")).toBe(0);
  });
  it("then the same with underscores and spaces ignored, or the exact name", () => {
    expect(rank("hanahost")).toBe(1);
    expect(rank("hana host")).toBe(1);
    expect(rank("hanah")).toBe(1); // the social name hana_h, loosely
  });
  it("then names that start with what was typed, then the rest", () => {
    expect(rank("han")).toBe(2);
    expect(rank("host")).toBe(3);
    expect(rank("live")).toBe(3);
  });
});

describe("ordering results", () => {
  it("puts the best match first, then goes by name, and shows at most 20", () => {
    const terms = searchTerms("hana")!;
    const exact = { displayName: "Zed", handle: "hana", handleKey: "hana", socials: [] };
    const starts = { displayName: "Hana Banana", handle: "banana", handleKey: "banana", socials: [] };
    const inside = { displayName: "Oh Hana", handle: "ohh", handleKey: "ohh", socials: [] };
    expect(orderResults([inside, starts, exact], terms).map((h) => h.handle)).toEqual(["hana", "banana", "ohh"]);
    const many = Array.from({ length: 30 }, (_, i) => ({ displayName: `Hana ${String(i).padStart(2, "0")}`, handle: `h${i}`, handleKey: `h${i}`, socials: [] }));
    const shown = orderResults(many, terms);
    expect(shown.length).toBe(SEARCH.results);
    expect(shown[0].displayName).toBe("Hana 00");
  });
});

describe('the daily draw of "Hosts to explore" (plans/75-easier-to-use.md, part 7)', () => {
  const ids = Array.from({ length: 40 }, (_, at) => `host-${at}`);

  it("gives the same order all day, whatever order the hosts came in", () => {
    const morning = dailyDraw(ids, drawDay(new Date("2026-12-02T00:00:00Z")));
    const evening = dailyDraw([...ids].reverse(), drawDay(new Date("2026-12-02T23:59:59Z")));
    expect(evening).toEqual(morning);
    expect([...morning].sort()).toEqual([...ids].sort());
  });
  it("is drawn anew the next day, and is not simply the hosts by name", () => {
    const today = dailyDraw(ids, "2026-12-02");
    // (Two days can give the same order by chance; with forty hosts these two do not.)
    expect(dailyDraw(ids, "2026-12-03")).not.toEqual(today);
    expect(today).not.toEqual([...ids].sort());
  });
  it("puts the hosts who are available now first, fills the rest by the draw, and never shows more than six", () => {
    const drawn = dailyDraw(ids, "2026-12-02");
    const shown = exploreOrder(drawn, [drawn[9], drawn[20]]);
    expect(shown).toEqual([drawn[9], drawn[20], drawn[0], drawn[1], drawn[2], drawn[3]]);
    expect(exploreOrder(drawn, [])).toEqual(drawn.slice(0, SEARCH.explore));
    expect(exploreOrder(drawn, drawn.slice(10, 20))).toEqual(drawn.slice(10, 16));
    expect(exploreOrder(["a", "b"], ["b"])).toEqual(["b", "a"]);
    expect(exploreOrder([], [])).toEqual([]);
  });
});

describe("what leads a host's line under the search box (the founder, 15 December 2026)", () => {
  const maya = { displayName: "Maya", socials: ["mayacooks", "maya_at_home"] };
  it("an account, when the typed words began with @ and found one", () => {
    expect(leadingAccount(maya, "@mayacooks")).toBe(0);
    expect(leadingAccount(maya, " @MAYA_AT ")).toBe(1);
    // "@maya" fits both accounts equally: the one that stands first.
    expect(leadingAccount(maya, "@maya")).toBe(0);
    // A full-width "＠" from a phone keyboard counts as "@".
    expect(leadingAccount(maya, "＠mayacooks")).toBe(0);
  });
  it("an account, when the words fit it better than her name", () => {
    expect(leadingAccount(maya, "mayacooks")).toBe(0);
    expect(leadingAccount(maya, "mayac")).toBe(0);
    expect(leadingAccount(maya, "home")).toBe(1);
    // Underscores and spaces are ignored for an account, as in the search itself.
    expect(leadingAccount(maya, "maya at home")).toBe(1);
    expect(leadingAccount({ displayName: "Maya", socials: ["cooks", "maya"] }, "maya_")).toBe(1);
  });
  it("her name, when the words fit it as well as an account or better", () => {
    expect(leadingAccount(maya, "Maya")).toBeNull();
    expect(leadingAccount(maya, "may")).toBeNull();
    expect(leadingAccount({ displayName: "Maya", socials: ["maya"] }, "maya")).toBeNull();
  });
  it("her name, when no account was found: by her name or her Connect handle alone, or with no account at all", () => {
    expect(leadingAccount({ displayName: "Zed", socials: ["mayacooks"] }, "zed")).toBeNull();
    expect(leadingAccount(maya, "@maya-k")).toBeNull();
    expect(leadingAccount({ displayName: "Maya", socials: [] }, "@maya")).toBeNull();
  });
  it("her name for words too short to search with", () => {
    expect(leadingAccount(maya, "@")).toBeNull();
    expect(leadingAccount(maya, "@m")).toBeNull();
  });
});
