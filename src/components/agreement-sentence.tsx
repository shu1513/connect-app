import Link from "next/link";
import { blanksOf, say } from "@/lib/home/say";
import { Marked } from "./marked";

/** A document the sign-up button accepts, with the address of exactly the version in effect. */
export type AgreementShown = { name: string; title: string; version: string; href: string };

/** The places of the documents in a sentence: `<first>…</first>`, `{first}`, and so on. */
const PLACES = ["first", "second", "third", "fourth"] as const;

/**
 * The sentence right above a button that accepts documents (plans/112-sign-up-on-one-page.md; the welcome
 * step): it names the button's own words, in the same language as the button, and each document's name is a
 * link to the exact version, by its place in the sentence. The names and the links look like links
 * (docs/legal/lawyer-review-2026-12-03.md, point 1).
 *
 * `sentences`: the sentence for one document, for two, and so on (src/lib/home/sign-in-words.ts,
 * src/lib/home/welcome-words.ts). There is one for every number of documents a page can show; a number past
 * the last is said with the last.
 */
export function AgreementSentence({ sentences, button, agreements, language }: { sentences: readonly string[]; button: string; agreements: AgreementShown[]; language: string }) {
  const sentence = sentences[Math.min(agreements.length, sentences.length) - 1] ?? "";
  const titles = Object.fromEntries(PLACES.map((place, at) => [place, agreements[at]?.title ?? ""]));
  function linked(place: number, said: string) {
    const agreement = agreements[place];
    if (!agreement) return said;
    return (
      <Link href={agreement.href} target="_blank" className="font-medium text-blue-700 underline underline-offset-2" data-agreement={`${agreement.name}@${agreement.version}`}>
        {said}
      </Link>
    );
  }
  // (A sentence for fewer documents has fewer blanks; the values it does not name are not handed to it.)
  const values = { button, ...Object.fromEntries(blanksOf(sentence).filter((blank) => blank in titles).map((blank) => [blank, titles[blank]])) };
  return <Marked sentence={say(sentence as string, values, language)} marks={Object.fromEntries(PLACES.map((place, at) => [place, (said: string) => linked(at, said)]))} />;
}
