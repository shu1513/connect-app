import { describe, expect, it } from "vitest";
import { LIST_WORDS } from "@/lib/home/list-words";
import { EARNINGS_BOX_WORDS, EARNINGS_TERMS } from "./earnings-box-words";
import { earningsLines } from "./earnings-lines";
import { FEE_TERMS } from "./fee-terms";
import { pressMarkOf } from "./press-mark";
import { readyLinked } from "./ready-link";

const said = earningsLines({ box: EARNINGS_BOX_WORDS, terms: EARNINGS_TERMS, lists: LIST_WORDS, listsEnglish: LIST_WORDS, fee: FEE_TERMS }, "en");

describe("the ready amount with its things as a link (plans/186)", () => {
  it("cuts the earnings box's own sentence around what the money is from", () => {
    expect(readyLinked(said.ready, "$236.25", [said.from.calls(5)])).toEqual({ stressed: "Ready to collect: $236.25", before: " (from ", things: "5 calls", after: ")" });
    expect(readyLinked(said.ready, "$29.36", [said.from.calls(2), said.from.expired])).toMatchObject({ before: " (from ", after: ")" });
    expect(readyLinked(said.ready, "$29.36", [said.from.calls(2), said.from.expired]).things).toContain("2 calls");
  });

  it("has nothing to link when the amount is from nothing named", () => {
    expect(readyLinked(said.ready, "$0.00", [])).toEqual({ stressed: "Ready to collect: $0.00", before: "", things: "", after: "" });
  });

  it("links nothing when a sentence does not let the things be found", () => {
    const odd = (amount: string, things: readonly string[]) => [{ bold: `Ready: ${amount}` }, things.length > 0 ? " (several things)" : ""];
    expect(readyLinked(odd, "$5.00", ["2 calls"])).toEqual({ stressed: "Ready: $5.00", before: " (several things)", things: "", after: "" });
  });
});

describe("the mark of the host a collect form was drawn for (plans/186)", () => {
  it("is the same for one host, differs between hosts, and is not her account's number", () => {
    expect(pressMarkOf("host-1")).toBe(pressMarkOf("host-1"));
    expect(pressMarkOf("host-1")).not.toBe(pressMarkOf("host-2"));
    expect(pressMarkOf("host-1")).toMatch(/^[0-9a-f]{16}$/);
    expect(pressMarkOf("host-1")).not.toContain("host-1");
  });
});
