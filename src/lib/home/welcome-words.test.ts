import { describe, expect, it } from "vitest";
import { SIGN_IN_WORDS } from "./sign-in-words";
import { agreeingSentences, agreementPieces, agreementSaid, WELCOME_WORDS } from "./welcome-words";

const plain = agreeingSentences(WELCOME_WORDS, SIGN_IN_WORDS, false);

describe("the sentence beside a button that accepts documents, said (plans/171)", () => {
  it("names the button's own words and each document, with each document's place marked", () => {
    expect(agreementSaid(plain, "Create account", ["Terms of Service"], "en")).toBe('By pressing "Create account" you agree to the <first>Terms of Service</first>.');
    expect(agreementSaid(plain, "Create account", ["Terms of Service", "Payment Terms"], "en")).toBe('By pressing "Create account" you agree to the <first>Terms of Service</first> and the <second>Payment Terms</second>.');
  });

  it("is not said at all with no document, or with more documents than a sentence names", () => {
    expect(agreementSaid(plain, "Go", [], "en")).toBeNull();
    expect(agreementSaid(plain, "Go", ["A", "B", "C", "D", "E"], "en")).toBeNull();
    expect(agreementSaid(plain.slice(0, 2), "Go", ["A", "B", "C"], "en")).toBeNull();
  });
});

describe("that sentence as the phone app draws it", () => {
  it("piece by piece: plain words, and for each marked place the document that stands there", () => {
    expect(agreementPieces('By pressing "Go" you agree to the <first>Terms of Service</first> and the <second>Payment Terms</second>.', 2)).toEqual(['By pressing "Go" you agree to the ', { document: 0 }, " and the ", { document: 1 }, "."]);
    // A language that names the documents in another order keeps each mark with its own document.
    expect(agreementPieces("<second>Payment Terms</second>, <first>Terms of Service</first>", 2)).toEqual([{ document: 1 }, ", ", { document: 0 }]);
  });

  it("a marked place is its own document whatever stands inside the mark: no name can lead to another document's version", () => {
    expect(agreementPieces("<first>Payment Terms</first> and <second>Terms of Service</second>", 2)).toEqual([{ document: 0 }, " and ", { document: 1 }]);
  });

  it("is not drawn unless every document has its place marked exactly once and nothing else is marked", () => {
    expect(agreementPieces("the <first>A</first>", 2)).toBeNull();
    expect(agreementPieces("the <first>A</first> and the <first>A</first>", 2)).toBeNull();
    expect(agreementPieces("the <first>A</first> and the <third>C</third>", 2)).toBeNull();
    expect(agreementPieces("the <first>A</first> and the <other>B</other>", 2)).toBeNull();
    expect(agreementPieces("the <first>A</first>, <second>B</second>, <third>C</third>", 2)).toBeNull();
    expect(agreementPieces("no marks at all", 1)).toBeNull();
    expect(agreementPieces("", 0)).toBeNull();
  });

  it("every sentence the server can send is drawn whole: one to four documents, plain and updated", () => {
    const titles = ["Terms of Service", "Payment Terms", "Community Rules", "Host Agreement"];
    for (const updated of [false, true])
      for (let count = 1; count <= 4; count++) {
        const said = agreementSaid(agreeingSentences(WELCOME_WORDS, SIGN_IN_WORDS, updated), "Go", titles.slice(0, count), "en");
        const pieces = agreementPieces(said ?? "", count);
        expect(pieces?.filter((piece) => typeof piece !== "string")).toEqual(titles.slice(0, count).map((_, document) => ({ document })));
      }
  });
});
