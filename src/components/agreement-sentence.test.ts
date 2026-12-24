import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { translated } from "@/lib/home/translated";
import { agreeingSentences, WELCOME_WORDS } from "@/lib/home/welcome-words";
import { AgreementSentence } from "./agreement-sentence";

const three = [
  { name: "terms-of-service", title: "Terms of Service", version: "2026-12-01", href: "/terms/2026-12-01" },
  { name: "payment-terms", title: "Payment Terms", version: "2026-12-02", href: "/payment-terms/2026-12-02" },
  { name: "community-rules", title: "Community Rules", version: "2026-12-03", href: "/rules/2026-12-03" },
];
const drawn = (words: typeof SIGN_IN_WORDS, agreements: typeof three, language: string) =>
  renderToStaticMarkup(createElement(AgreementSentence, { sentences: [words.agreeOne, words.agreeTwo, words.agreeThree], button: words.createAccount, agreements, language }));
/** Each link as drawn: its words, where it leads, and the document and version it stands for. */
const links = (markup: string) => [...markup.matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)].map((found) => ({ said: found[2], href: /href="([^"]*)"/.exec(found[1])?.[1], stands: /data-agreement="([^"]*)"/.exec(found[1])?.[1] }));
const text = (markup: string) => markup.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"');

describe("the sentence above the sign-up button, as drawn", () => {
  it("reads as it always did, and each document's name leads to exactly its own version", () => {
    const markup = drawn(SIGN_IN_WORDS, three, "en");
    expect(text(markup)).toBe('By pressing "Create account" you agree to the Terms of Service, the Payment Terms and the Community Rules.');
    expect(links(markup)).toEqual([
      { said: "Terms of Service", href: "/terms/2026-12-01", stands: "terms-of-service@2026-12-01" },
      { said: "Payment Terms", href: "/payment-terms/2026-12-02", stands: "payment-terms@2026-12-02" },
      { said: "Community Rules", href: "/rules/2026-12-03", stands: "community-rules@2026-12-03" },
    ]);
  });

  it("a translation that names the documents in another order still links each to its own", () => {
    const other = translated(SIGN_IN_WORDS, {
      createAccount: [SIGN_IN_WORDS.createAccount, "Konto erstellen"],
      agreeThree: [SIGN_IN_WORDS.agreeThree, "„{button}“: <third>{third}</third>, <first>{first}</first> und <second>{second}</second>."],
    });
    const markup = drawn(other, three, "de");
    expect(text(markup)).toBe("„Konto erstellen“: Community Rules, Terms of Service und Payment Terms.");
    expect(links(markup).map((link) => `${link.said} ${link.stands}`)).toEqual(["Community Rules community-rules@2026-12-03", "Terms of Service terms-of-service@2026-12-01", "Payment Terms payment-terms@2026-12-02"]);
  });

  it("the welcome step: the button's own words, \"the updated\", and up to four documents, each with its link", () => {
    const host = { name: "host-agreement", title: "Host Agreement", version: "2026-12-04", href: "/host-agreement/2026-12-04" };
    const step = (updated: boolean, button: string, agreements: typeof three) =>
      renderToStaticMarkup(createElement(AgreementSentence, { sentences: agreeingSentences(WELCOME_WORDS, SIGN_IN_WORDS, updated), button, agreements, language: "en" }));
    // Word for word what the page wrote before it was one sentence.
    expect(text(step(false, WELCOME_WORDS.lastButton, three))).toBe('By pressing "Finish sign-up" you agree to the Terms of Service, the Payment Terms and the Community Rules.');
    expect(text(step(true, WELCOME_WORDS.termsButton, three))).toBe('By pressing "Accept the updated terms" you agree to the updated Terms of Service, the Payment Terms and the Community Rules.');
    expect(text(step(true, WELCOME_WORDS.hostButton, [host]))).toBe('By pressing "Accept the new version" you agree to the updated Host Agreement.');
    const four = step(true, WELCOME_WORDS.termsButton, [...three, host]);
    expect(text(four)).toBe('By pressing "Accept the updated terms" you agree to the updated Terms of Service, the Payment Terms, the Community Rules and the Host Agreement.');
    expect(links(four).map((link) => link.stands)).toEqual(["terms-of-service@2026-12-01", "payment-terms@2026-12-02", "community-rules@2026-12-03", "host-agreement@2026-12-04"]);
    // Every number of documents the step can show has a sentence that links each of them, updated or not.
    for (const updated of [false, true]) for (let count = 1; count <= 4; count++) expect(links(step(updated, "Go", [...three, host].slice(0, count))).length, `${updated} ${count}`).toBe(count);
    expect(text(step(false, "Go", [...three, host]))).toBe('By pressing "Go" you agree to the Terms of Service, the Payment Terms, the Community Rules and the Host Agreement.');
    expect(text(step(true, "Go", three.slice(0, 2)))).toBe('By pressing "Go" you agree to the updated Terms of Service and the Payment Terms.');
  });

  it("one document, and two", () => {
    expect(text(drawn(SIGN_IN_WORDS, three.slice(0, 1), "en"))).toBe('By pressing "Create account" you agree to the Terms of Service.');
    expect(links(drawn(SIGN_IN_WORDS, three.slice(0, 2), "en")).map((link) => link.stands)).toEqual(["terms-of-service@2026-12-01", "payment-terms@2026-12-02"]);
  });
});
